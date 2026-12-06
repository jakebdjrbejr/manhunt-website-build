-- MANHUNT progression, configurable modes and one-time catch verification.
-- Apply after 0001_manhunt_schema.sql.

begin;

alter table public.profiles
  add column if not exists tokens integer not null default 0 check (tokens >= 0);

alter table public.games
  add column if not exists feature_settings jsonb not null default '{
    "miniGames": ["hide_seek", "quick_quiz", "memory_match", "code_breaker", "scavenger_clues"],
    "abilities": ["blackout", "clone", "scanner", "shield"],
    "notifications": true
  }'::jsonb;

create table if not exists public.token_ledger (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  game_id uuid references public.games(id) on delete set null,
  catch_id uuid references public.game_catches(id) on delete set null,
  amount integer not null check (amount > 0),
  reason text not null check (reason in ('game_completed', 'game_won', 'confirmed_catch')),
  created_at timestamptz not null default now()
);
create unique index if not exists token_ledger_game_reward_once
  on public.token_ledger(user_id, game_id, reason) where game_id is not null and reason in ('game_completed', 'game_won');
create unique index if not exists token_ledger_catch_reward_once
  on public.token_ledger(catch_id) where catch_id is not null;

create table if not exists public.catch_verification_codes (
  id uuid primary key default gen_random_uuid(),
  game_id uuid not null references public.games(id) on delete cascade,
  catch_id uuid not null unique references public.game_catches(id) on delete cascade,
  hider_id uuid not null references public.profiles(id) on delete cascade,
  code_hash text not null unique,
  expires_at timestamptz not null default (now() + interval '10 minutes'),
  used_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.dev_game_config (
  id boolean primary key default true check (id),
  config jsonb not null default '{
    "miniGames": [
      {"id":"hide_seek","name":"Hide & Seek","description":"A short virtual seeker round","enabled":true,"durationSeconds":180},
      {"id":"quick_quiz","name":"Quick Quiz","description":"Answer timed trivia questions","enabled":true,"durationSeconds":90},
      {"id":"memory_match","name":"Memory Match","description":"Remember and match a pattern","enabled":true,"durationSeconds":90},
      {"id":"code_breaker","name":"Code Breaker","description":"Solve a sequence of clues","enabled":true,"durationSeconds":120},
      {"id":"scavenger_clues","name":"Scavenger Clues","description":"Complete safe, in-app clue prompts","enabled":true,"durationSeconds":180}
    ],
    "abilities": [
      {"id":"blackout","name":"Blackout","description":"Hide your avatar in a virtual mini-game","enabled":true,"cost":40,"cooldownSeconds":60},
      {"id":"clone","name":"Clone","description":"Create a decoy avatar in a virtual mini-game","enabled":true,"cost":60,"cooldownSeconds":90},
      {"id":"scanner","name":"Scanner","description":"Reveal a virtual hint","enabled":true,"cost":35,"cooldownSeconds":45},
      {"id":"shield","name":"Shield","description":"Block one virtual ability","enabled":true,"cost":50,"cooldownSeconds":90}
    ],
    "rewards":{"gameCompleted":15,"gameWon":50,"confirmedCatch":25}
  }'::jsonb,
  updated_at timestamptz not null default now()
);
insert into public.dev_game_config(id) values (true) on conflict (id) do nothing;

alter table public.token_ledger enable row level security;
alter table public.catch_verification_codes enable row level security;
alter table public.dev_game_config enable row level security;

revoke all on public.token_ledger, public.catch_verification_codes, public.dev_game_config from anon, authenticated;
grant all on public.token_ledger, public.catch_verification_codes, public.dev_game_config to service_role;

-- Players can read their own token history, but rewards and codes are written only by RPCs.
grant select on public.token_ledger to authenticated;
create policy token_ledger_select_own on public.token_ledger for select to authenticated
  using (user_id = auth.uid());

create or replace function public.is_dev_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.administrator_allowlist a
    where lower(a.email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  );
$$;

create or replace function public.get_dev_game_config()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_config jsonb;
begin
  if not public.is_dev_admin() then raise exception 'Not authorised.'; end if;
  select config into v_config from public.dev_game_config where id = true;
  return v_config;
end;
$$;

create or replace function public.save_dev_game_config(p_config jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_config jsonb;
begin
  if not public.is_dev_admin() then raise exception 'Not authorised.'; end if;
  if jsonb_typeof(p_config) <> 'object' then raise exception 'Invalid configuration.'; end if;
  if jsonb_typeof(p_config -> 'miniGames') <> 'array'
     or jsonb_typeof(p_config -> 'abilities') <> 'array'
     or jsonb_typeof(p_config -> 'rewards') <> 'object' then
    raise exception 'Configuration is missing required sections.';
  end if;
  if (p_config #>> '{rewards,gameCompleted}')::integer not between 0 and 1000
     or (p_config #>> '{rewards,gameWon}')::integer not between 0 and 1000
     or (p_config #>> '{rewards,confirmedCatch}')::integer not between 0 and 1000 then
    raise exception 'Reward values must be between 0 and 1000.';
  end if;
  update public.dev_game_config set config = p_config, updated_at = now()
   where id = true returning config into v_config;
  return v_config;
end;
$$;

create or replace function public.save_game_feature_settings(p_game uuid, p_settings jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare v_user uuid := public.assert_active_user();
begin
  if jsonb_typeof(p_settings) <> 'object'
     or jsonb_typeof(p_settings -> 'miniGames') <> 'array'
     or jsonb_typeof(p_settings -> 'abilities') <> 'array'
     or jsonb_typeof(p_settings -> 'notifications') <> 'boolean' then
    raise exception 'Invalid game feature settings.';
  end if;
  update public.games set feature_settings = p_settings
   where id = p_game and host_id = v_user and status = 'lobby';
  if not found then raise exception 'Only the host can change settings before the game starts.'; end if;
end;
$$;

create or replace function public.issue_catch_code(p_game uuid, p_hider uuid)
returns text language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := public.assert_active_user();
  v_code text;
  v_catch uuid;
  v_chars text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  i integer;
begin
  if not exists (
    select 1 from public.games g
    join public.game_members h on h.game_id = g.id and h.user_id = v_user and h.role = 'hunter' and h.status = 'active'
    join public.game_members t on t.game_id = g.id and t.user_id = p_hider and t.role = 'hider' and t.status = 'active'
    where g.id = p_game and g.status = 'active'
  ) then raise exception 'Only an active hunter can issue a catch code for an active hider.'; end if;

  if exists (select 1 from public.game_catches where game_id = p_game and hider_id = p_hider and status in ('pending','disputed')) then
    raise exception 'A catch report is already awaiting confirmation for this player.';
  end if;

  insert into public.game_catches(game_id, hunter_id, hider_id, status)
  values (p_game, v_user, p_hider, 'pending') returning id into v_catch;

  loop
    v_code := '';
    for i in 1..8 loop
      v_code := v_code || substr(v_chars, 1 + floor(random() * length(v_chars))::integer, 1);
    end loop;
    exit when not exists (select 1 from public.catch_verification_codes where code_hash = md5(v_code));
  end loop;

  insert into public.catch_verification_codes(game_id, catch_id, hider_id, code_hash)
  values (p_game, v_catch, p_hider, md5(v_code));

  perform public.notify(p_hider, 'catch_code_required', 'Confirm a catch',
    'A hunter has reported a catch. Enter the one-time code they give you to confirm, or dispute the report.', '/game/' ||
    (select code from public.games where id = p_game));
  return v_code;
end;
$$;

create or replace function public.confirm_catch_code(p_game uuid, p_code text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := public.assert_active_user();
  v_verification public.catch_verification_codes%rowtype;
  v_catch public.game_catches%rowtype;
  v_code text := upper(trim(coalesce(p_code, '')));
  v_config jsonb;
  r record;
  v_reward integer := 25;
begin
  if char_length(v_code) <> 8 then raise exception 'Enter the 8-character catch code.'; end if;

  select * into v_verification from public.catch_verification_codes
   where game_id = p_game and hider_id = v_user and code_hash = md5(v_code)
     and used_at is null and expires_at > now()
   for update;
  if not found then raise exception 'That code is invalid, expired or already used.'; end if;

  select * into v_catch from public.game_catches where id = v_verification.catch_id and status = 'pending' for update;
  if not found then raise exception 'This catch is no longer awaiting confirmation.'; end if;

  update public.catch_verification_codes set used_at = now() where id = v_verification.id;
  update public.game_catches set status = 'confirmed', resolved_at = now() where id = v_catch.id;
  update public.game_members set status = 'caught' where game_id = p_game and user_id = v_user and status = 'active';
  update public.profiles set catches = catches + 1 where id = v_catch.hunter_id;

  select config into v_config from public.dev_game_config where id = true;
  v_reward := coalesce((v_config #>> '{rewards,confirmedCatch}')::integer, 25);
  insert into public.token_ledger(user_id, game_id, catch_id, amount, reason)
  values (v_catch.hunter_id, p_game, v_catch.id, v_reward, 'confirmed_catch')
  on conflict do nothing;
  update public.profiles set tokens = tokens + v_reward
   where id = v_catch.hunter_id
     and exists (select 1 from public.token_ledger where catch_id = v_catch.id and user_id = v_catch.hunter_id);

  if coalesce((select (feature_settings ->> 'notifications')::boolean from public.games where id = p_game), true) then
    for r in select user_id from public.game_members where game_id = p_game and status in ('active','caught') loop
      perform public.notify(r.user_id, 'player_caught', 'Player caught!',
        (select username from public.profiles where id = v_catch.hider_id) || ' has been caught by ' ||
        (select username from public.profiles where id = v_catch.hunter_id) || '.', '/game/' ||
        (select code from public.games where id = p_game));
    end loop;
  end if;

  perform public.check_win_conditions(p_game);
end;
$$;

create or replace function public.award_game_tokens()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_config jsonb;
  v_completed integer := 15;
  v_won integer := 50;
  v_entry uuid;
begin
  select config into v_config from public.dev_game_config where id = true;
  v_completed := coalesce((v_config #>> '{rewards,gameCompleted}')::integer, 15);
  v_won := coalesce((v_config #>> '{rewards,gameWon}')::integer, 50);

  insert into public.token_ledger(user_id, game_id, amount, reason)
  values (new.user_id, new.game_id, v_completed, 'game_completed')
  on conflict do nothing returning id into v_entry;
  if v_entry is not null then
    update public.profiles set tokens = tokens + v_completed where id = new.user_id;
  end if;

  if new.outcome = 'win' then
    v_entry := null;
    insert into public.token_ledger(user_id, game_id, amount, reason)
    values (new.user_id, new.game_id, v_won, 'game_won')
    on conflict do nothing returning id into v_entry;
    if v_entry is not null then
      update public.profiles set tokens = tokens + v_won where id = new.user_id;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists games_award_tokens on public.games;
drop trigger if exists game_results_award_tokens on public.game_results;
create trigger game_results_award_tokens after insert on public.game_results
  for each row execute function public.award_game_tokens();

revoke execute on function public.is_dev_admin() from public, anon, authenticated;
revoke execute on function public.get_dev_game_config() from public, anon, authenticated;
revoke execute on function public.save_dev_game_config(jsonb) from public, anon, authenticated;
revoke execute on function public.save_game_feature_settings(uuid, jsonb) from public, anon, authenticated;
revoke execute on function public.issue_catch_code(uuid, uuid) from public, anon, authenticated;
revoke execute on function public.confirm_catch_code(uuid, text) from public, anon, authenticated;
grant execute on function public.get_dev_game_config() to authenticated;
grant execute on function public.save_dev_game_config(jsonb) to authenticated;
grant execute on function public.save_game_feature_settings(uuid, jsonb) to authenticated;
grant execute on function public.issue_catch_code(uuid, uuid) to authenticated;
grant execute on function public.confirm_catch_code(uuid, text) to authenticated;

commit;
