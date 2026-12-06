-- MANHUNT core schema
-- All game mutations go through SECURITY DEFINER RPCs that validate the caller.
-- Tables only grant SELECT (plus narrow column updates) to client roles.

begin;

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text not null check (username ~ '^[A-Za-z0-9_]{3,20}$'),
  avatar_url text check (avatar_url is null or char_length(avatar_url) <= 500),
  bio text check (bio is null or char_length(bio) <= 200),
  games_played int not null default 0,
  wins int not null default 0,
  losses int not null default 0,
  catches int not null default 0,
  is_banned boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index profiles_username_lower_idx on public.profiles (lower(username));

create table public.administrator_allowlist (
  email text primary key check (email = lower(email)),
  added_at timestamptz not null default now()
);

create table public.games (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[A-Z0-9]{6}$'),
  name text not null check (char_length(name) between 3 and 60),
  description text not null default '' check (char_length(description) <= 500),
  host_id uuid not null references public.profiles(id) on delete cascade,
  min_players int not null check (min_players between 2 and 50),
  max_players int not null check (max_players between 2 and 50),
  hunter_count int not null check (hunter_count >= 1),
  duration_minutes int not null check (duration_minutes between 5 and 240),
  hunter_selection text not null check (hunter_selection in ('random', 'host_pick')),
  is_public boolean not null default true,
  rules text not null default '' check (char_length(rules) <= 2000),
  center_lat double precision not null check (center_lat between -90 and 90),
  center_lng double precision not null check (center_lng between -180 and 180),
  radius_m int not null check (radius_m between 50 and 5000),
  status text not null default 'lobby' check (status in ('lobby', 'active', 'ended', 'cancelled')),
  player_count int not null default 0,
  winner text check (winner in ('hunters', 'hiders')),
  end_reason text,
  started_at timestamptz,
  ends_at timestamptz,
  ended_at timestamptz,
  created_at timestamptz not null default now(),
  check (min_players <= max_players),
  check (hunter_count < min_players)
);
create index games_status_public_idx on public.games (status, is_public, created_at desc);

create table public.game_members (
  game_id uuid not null references public.games(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null default 'unassigned' check (role in ('unassigned', 'hunter', 'hider')),
  is_ready boolean not null default false,
  status text not null default 'active' check (status in ('active', 'caught', 'left', 'removed')),
  joined_at timestamptz not null default now(),
  primary key (game_id, user_id)
);
create index game_members_user_idx on public.game_members (user_id, status);

create table public.game_catches (
  id uuid primary key default gen_random_uuid(),
  game_id uuid not null references public.games(id) on delete cascade,
  hunter_id uuid not null references public.profiles(id) on delete cascade,
  hider_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'confirmed', 'disputed', 'upheld', 'rejected')),
  dispute_reason text check (dispute_reason is null or char_length(dispute_reason) <= 300),
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);
create unique index game_catches_one_open_per_hider
  on public.game_catches (game_id, hider_id) where status in ('pending', 'disputed');

create table public.game_results (
  id uuid primary key default gen_random_uuid(),
  game_id uuid not null references public.games(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null check (role in ('hunter', 'hider')),
  outcome text not null check (outcome in ('win', 'loss', 'draw')),
  created_at timestamptz not null default now(),
  unique (game_id, user_id)
);

create table public.achievements (
  id text primary key,
  name text not null,
  description text not null,
  icon text not null
);

create table public.user_achievements (
  user_id uuid not null references public.profiles(id) on delete cascade,
  achievement_id text not null references public.achievements(id) on delete cascade,
  earned_at timestamptz not null default now(),
  primary key (user_id, achievement_id)
);

create table public.announcements (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 3 and 120),
  body text not null check (char_length(body) between 1 and 5000),
  category text not null default 'news' check (category in ('update', 'feature', 'news', 'notice')),
  is_pinned boolean not null default false,
  is_published boolean not null default true,
  author_email text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.player_reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  reported_user_id uuid not null references public.profiles(id) on delete cascade,
  game_id uuid references public.games(id) on delete set null,
  reason text not null check (reason in ('cheating', 'harassment', 'unsafe_behaviour', 'inappropriate_name', 'other')),
  details text not null default '' check (char_length(details) <= 1000),
  status text not null default 'open' check (status in ('open', 'reviewing', 'actioned', 'dismissed')),
  admin_notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (reporter_id <> reported_user_id)
);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  type text not null,
  title text not null,
  body text not null default '',
  link text,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);
create index notifications_user_idx on public.notifications (user_id, created_at desc);

create table public.moderation_actions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  admin_email text not null,
  action text not null check (action in ('warn', 'ban', 'unban')),
  reason text not null default '',
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Row Level Security + grants
-- ---------------------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.administrator_allowlist enable row level security;
alter table public.games enable row level security;
alter table public.game_members enable row level security;
alter table public.game_catches enable row level security;
alter table public.game_results enable row level security;
alter table public.achievements enable row level security;
alter table public.user_achievements enable row level security;
alter table public.announcements enable row level security;
alter table public.player_reports enable row level security;
alter table public.notifications enable row level security;
alter table public.moderation_actions enable row level security;

revoke all on all tables in schema public from anon, authenticated;
grant all on all tables in schema public to service_role;

create or replace function public.is_game_member(p_game uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.game_members m
    where m.game_id = p_game and m.user_id = auth.uid() and m.status in ('active', 'caught')
  );
$$;

-- profiles: public read, owner may edit username/avatar/bio only
grant select on public.profiles to anon, authenticated;
grant update (username, avatar_url, bio) on public.profiles to authenticated;
create policy profiles_select_all on public.profiles for select using (true);
create policy profiles_update_own on public.profiles for update to authenticated
  using (auth.uid() = id) with check (auth.uid() = id);

-- games: public games for all, private games for host/members
grant select on public.games to anon, authenticated;
create policy games_select on public.games for select
  using (is_public or host_id = auth.uid() or public.is_game_member(id));

grant select on public.game_members to anon, authenticated;
create policy game_members_select on public.game_members for select
  using (
    public.is_game_member(game_id)
    or exists (select 1 from public.games g where g.id = game_id and g.is_public)
  );

grant select on public.game_catches to authenticated;
create policy game_catches_select on public.game_catches for select to authenticated
  using (public.is_game_member(game_id));

grant select on public.game_results to anon, authenticated;
create policy game_results_select on public.game_results for select using (true);

grant select on public.achievements to anon, authenticated;
create policy achievements_select on public.achievements for select using (true);

grant select on public.user_achievements to anon, authenticated;
create policy user_achievements_select on public.user_achievements for select using (true);

grant select on public.announcements to anon, authenticated;
create policy announcements_select_published on public.announcements for select using (is_published);

grant select on public.player_reports to authenticated;
grant insert (reported_user_id, game_id, reason, details) on public.player_reports to authenticated;
create policy player_reports_select_own on public.player_reports for select to authenticated
  using (reporter_id = auth.uid());
create policy player_reports_insert_own on public.player_reports for insert to authenticated
  with check (reporter_id = auth.uid() and reported_user_id <> auth.uid());

grant select, delete on public.notifications to authenticated;
grant update (is_read) on public.notifications to authenticated;
create policy notifications_select_own on public.notifications for select to authenticated
  using (user_id = auth.uid());
create policy notifications_update_own on public.notifications for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy notifications_delete_own on public.notifications for delete to authenticated
  using (user_id = auth.uid());

-- administrator_allowlist and moderation_actions: service role only (no client policies)

-- ---------------------------------------------------------------------------
-- Triggers
-- ---------------------------------------------------------------------------

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_base text;
  v_name text;
begin
  v_base := regexp_replace(coalesce(new.raw_user_meta_data ->> 'username', ''), '[^A-Za-z0-9_]', '', 'g');
  if char_length(v_base) < 3 then
    v_base := 'player';
  end if;
  v_base := left(v_base, 20);
  v_name := v_base;
  while exists (select 1 from public.profiles where lower(username) = lower(v_name)) loop
    v_name := left(v_base, 15) || '_' || lpad(floor(random() * 10000)::int::text, 4, '0');
  end loop;
  insert into public.profiles (id, username) values (new.id, v_name) on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.touch_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger profiles_touch before update on public.profiles
  for each row execute function public.touch_updated_at();
create trigger announcements_touch before update on public.announcements
  for each row execute function public.touch_updated_at();
create trigger player_reports_touch before update on public.player_reports
  for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------------
-- Internal helpers (not callable by clients)
-- ---------------------------------------------------------------------------

create or replace function public.notify(p_user uuid, p_type text, p_title text, p_body text, p_link text)
returns void language sql security definer set search_path = '' as $$
  insert into public.notifications (user_id, type, title, body, link)
  values (p_user, p_type, p_title, coalesce(p_body, ''), p_link);
$$;

create or replace function public.assert_active_user()
returns uuid language plpgsql stable security definer set search_path = '' as $$
declare
  v_user uuid := auth.uid();
begin
  if v_user is null then
    raise exception 'You must be signed in to do that.';
  end if;
  if not exists (select 1 from public.profiles where id = v_user) then
    raise exception 'Your player profile could not be found.';
  end if;
  if exists (select 1 from public.profiles where id = v_user and is_banned) then
    raise exception 'Your account is suspended.';
  end if;
  return v_user;
end;
$$;

create or replace function public.generate_game_code()
returns text language plpgsql volatile security definer set search_path = '' as $$
declare
  v_chars text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  v_code text;
  i int;
begin
  loop
    v_code := '';
    for i in 1..6 loop
      v_code := v_code || substr(v_chars, 1 + floor(random() * length(v_chars))::int, 1);
    end loop;
    exit when not exists (select 1 from public.games where code = v_code);
  end loop;
  return v_code;
end;
$$;

create or replace function public.user_in_open_game(p_user uuid, p_except uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.game_members m
    join public.games g on g.id = m.game_id
    where m.user_id = p_user
      and m.status in ('active', 'caught')
      and g.status in ('lobby', 'active')
      and (p_except is null or g.id <> p_except)
  );
$$;

create or replace function public.finalize_game(p_game uuid, p_winner text, p_reason text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_code text;
  r record;
begin
  update public.games
     set status = 'ended', winner = p_winner, end_reason = p_reason, ended_at = now()
   where id = p_game and status = 'active'
  returning code into v_code;
  if not found then
    return;
  end if;

  insert into public.game_results (game_id, user_id, role, outcome)
  select p_game, m.user_id, m.role,
         case
           when p_winner is null then 'draw'
           when (m.role = 'hunter' and p_winner = 'hunters') or (m.role = 'hider' and p_winner = 'hiders') then 'win'
           else 'loss'
         end
    from public.game_members m
   where m.game_id = p_game and m.status in ('active', 'caught') and m.role in ('hunter', 'hider')
  on conflict (game_id, user_id) do nothing;

  -- Pending/disputed catch reports are closed when the game ends
  update public.game_catches set status = 'rejected', resolved_at = now()
   where game_id = p_game and status in ('pending', 'disputed');

  if p_winner is not null then
    update public.profiles p
       set games_played = p.games_played + 1,
           wins = p.wins + (r2.outcome = 'win')::int,
           losses = p.losses + (r2.outcome = 'loss')::int
      from public.game_results r2
     where r2.game_id = p_game and r2.user_id = p.id;

    insert into public.user_achievements (user_id, achievement_id)
    select user_id, 'first_game' from public.game_results where game_id = p_game
    on conflict do nothing;

    insert into public.user_achievements (user_id, achievement_id)
    select user_id, 'first_win' from public.game_results where game_id = p_game and outcome = 'win'
    on conflict do nothing;

    insert into public.user_achievements (user_id, achievement_id)
    select user_id, 'apex_hunter' from public.game_results
     where game_id = p_game and outcome = 'win' and role = 'hunter'
    on conflict do nothing;

    insert into public.user_achievements (user_id, achievement_id)
    select r3.user_id, 'ghost' from public.game_results r3
      join public.game_members m on m.game_id = r3.game_id and m.user_id = r3.user_id
     where r3.game_id = p_game and r3.outcome = 'win' and r3.role = 'hider' and m.status = 'active'
    on conflict do nothing;

    insert into public.user_achievements (user_id, achievement_id)
    select p.id, 'veteran_10' from public.profiles p
      join public.game_results r4 on r4.user_id = p.id and r4.game_id = p_game
     where p.games_played >= 10
    on conflict do nothing;

    insert into public.user_achievements (user_id, achievement_id)
    select p.id, 'champion_10' from public.profiles p
      join public.game_results r5 on r5.user_id = p.id and r5.game_id = p_game
     where p.wins >= 10
    on conflict do nothing;
  end if;

  for r in select user_id from public.game_members where game_id = p_game and status in ('active', 'caught') loop
    perform public.notify(r.user_id, 'game_ended', 'Game over',
      coalesce(p_reason, 'The game has ended.'), '/game/' || v_code);
  end loop;
end;
$$;

create or replace function public.check_win_conditions(p_game uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.games where id = p_game and status = 'active') then
    return;
  end if;
  if not exists (
    select 1 from public.game_members
     where game_id = p_game and role = 'hider' and status = 'active'
  ) then
    perform public.finalize_game(p_game, 'hunters', 'Every hider was caught. Hunters win.');
  elsif not exists (
    select 1 from public.game_members
     where game_id = p_game and role = 'hunter' and status in ('active', 'caught')
  ) then
    perform public.finalize_game(p_game, 'hiders', 'No hunters remain. Hiders win.');
  end if;
end;
$$;

create or replace function public.apply_catch(p_catch uuid, p_status text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  c public.game_catches%rowtype;
begin
  update public.game_catches set status = p_status, resolved_at = now()
   where id = p_catch
  returning * into c;

  update public.game_members set status = 'caught'
   where game_id = c.game_id and user_id = c.hider_id and status = 'active';

  update public.profiles set catches = catches + 1 where id = c.hunter_id;

  insert into public.user_achievements (user_id, achievement_id)
  values (c.hunter_id, 'first_catch') on conflict do nothing;

  insert into public.user_achievements (user_id, achievement_id)
  select id, 'tracker_5' from public.profiles where id = c.hunter_id and catches >= 5
  on conflict do nothing;

  perform public.check_win_conditions(c.game_id);
end;
$$;

-- ---------------------------------------------------------------------------
-- Client-callable RPCs
-- ---------------------------------------------------------------------------

create or replace function public.create_game(
  p_name text, p_description text, p_min_players int, p_max_players int, p_hunter_count int,
  p_duration_minutes int, p_hunter_selection text, p_is_public boolean, p_rules text,
  p_center_lat double precision, p_center_lng double precision, p_radius_m int
)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := public.assert_active_user();
  v_id uuid;
  v_code text;
begin
  if public.user_in_open_game(v_user, null) then
    raise exception 'You are already in an open game. Leave it before creating a new one.';
  end if;
  if p_hunter_count >= p_min_players then
    raise exception 'There must be fewer hunters than the minimum number of players.';
  end if;

  v_code := public.generate_game_code();

  insert into public.games (
    code, name, description, host_id, min_players, max_players, hunter_count, duration_minutes,
    hunter_selection, is_public, rules, center_lat, center_lng, radius_m, player_count
  ) values (
    v_code, trim(p_name), coalesce(trim(p_description), ''), v_user, p_min_players, p_max_players,
    p_hunter_count, p_duration_minutes, p_hunter_selection, p_is_public, coalesce(trim(p_rules), ''),
    p_center_lat, p_center_lng, p_radius_m, 1
  ) returning id into v_id;

  insert into public.game_members (game_id, user_id, is_ready) values (v_id, v_user, true);

  return jsonb_build_object('id', v_id, 'code', v_code);
end;
$$;

create or replace function public.join_game(p_code text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := public.assert_active_user();
  g public.games%rowtype;
  m public.game_members%rowtype;
begin
  select * into g from public.games where code = upper(trim(p_code)) for update;
  if not found then
    raise exception 'No game found with that code. Check it and try again.';
  end if;

  select * into m from public.game_members where game_id = g.id and user_id = v_user;
  if found and m.status in ('active', 'caught') then
    return jsonb_build_object('id', g.id, 'code', g.code);
  end if;
  if found and m.status = 'removed' then
    raise exception 'You were removed from this game by the host.';
  end if;
  if g.status = 'active' then
    raise exception 'This game has already started and can no longer be joined.';
  end if;
  if g.status in ('ended', 'cancelled') then
    raise exception 'This game is no longer available.';
  end if;
  if g.player_count >= g.max_players then
    raise exception 'This game is full.';
  end if;
  if public.user_in_open_game(v_user, g.id) then
    raise exception 'You are already in another open game. Leave it before joining a new one.';
  end if;

  if found then
    update public.game_members
       set status = 'active', is_ready = false, role = 'unassigned', joined_at = now()
     where game_id = g.id and user_id = v_user;
  else
    insert into public.game_members (game_id, user_id) values (g.id, v_user);
  end if;

  update public.games set player_count = player_count + 1 where id = g.id;

  return jsonb_build_object('id', g.id, 'code', g.code);
end;
$$;

create or replace function public.leave_game(p_game uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := auth.uid();
  g public.games%rowtype;
begin
  if v_user is null then
    raise exception 'You must be signed in to do that.';
  end if;
  select * into g from public.games where id = p_game for update;
  if not found then
    raise exception 'Game not found.';
  end if;
  if not exists (
    select 1 from public.game_members
     where game_id = p_game and user_id = v_user and status in ('active', 'caught')
  ) then
    return;
  end if;

  if g.status = 'lobby' then
    if g.host_id = v_user then
      update public.games set status = 'cancelled', end_reason = 'The host closed the lobby.', ended_at = now(), player_count = 0
       where id = p_game;
      update public.game_members set status = 'left' where game_id = p_game and status = 'active';
    else
      update public.game_members set status = 'left', is_ready = false, role = 'unassigned'
       where game_id = p_game and user_id = v_user;
      update public.games set player_count = greatest(player_count - 1, 0) where id = p_game;
    end if;
  elsif g.status = 'active' then
    if g.host_id = v_user then
      raise exception 'As host, end the game (or use emergency stop) before leaving.';
    end if;
    update public.game_members set status = 'left' where game_id = p_game and user_id = v_user;
    update public.games set player_count = greatest(player_count - 1, 0) where id = p_game;
    perform public.check_win_conditions(p_game);
  end if;
end;
$$;

create or replace function public.set_ready(p_game uuid, p_ready boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := public.assert_active_user();
begin
  if not exists (select 1 from public.games where id = p_game and status = 'lobby') then
    raise exception 'Ready status can only be changed in the lobby.';
  end if;
  update public.game_members set is_ready = p_ready
   where game_id = p_game and user_id = v_user and status = 'active';
  if not found then
    raise exception 'You are not in this lobby.';
  end if;
end;
$$;

create or replace function public.kick_player(p_game uuid, p_user uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := public.assert_active_user();
  g public.games%rowtype;
begin
  select * into g from public.games where id = p_game for update;
  if not found or g.host_id <> v_user then
    raise exception 'Only the host can remove players.';
  end if;
  if p_user = v_user then
    raise exception 'You cannot remove yourself.';
  end if;
  if g.status not in ('lobby', 'active') then
    raise exception 'Players can only be removed from an open game.';
  end if;
  update public.game_members set status = 'removed', is_ready = false
   where game_id = p_game and user_id = p_user and status in ('active', 'caught');
  if not found then
    raise exception 'That player is not in this game.';
  end if;
  update public.games set player_count = greatest(player_count - 1, 0) where id = p_game;
  update public.game_catches set status = 'rejected', resolved_at = now()
   where game_id = p_game and (hider_id = p_user or hunter_id = p_user) and status in ('pending', 'disputed');
  perform public.notify(p_user, 'removed', 'Removed from game',
    'The host removed you from "' || g.name || '".', '/play');
  if g.status = 'active' then
    perform public.check_win_conditions(p_game);
  end if;
end;
$$;

create or replace function public.assign_role(p_game uuid, p_user uuid, p_role text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := public.assert_active_user();
  g public.games%rowtype;
begin
  select * into g from public.games where id = p_game;
  if not found or g.host_id <> v_user then
    raise exception 'Only the host can assign roles.';
  end if;
  if g.status <> 'lobby' then
    raise exception 'Roles can only be assigned in the lobby.';
  end if;
  if g.hunter_selection <> 'host_pick' then
    raise exception 'This game assigns hunters randomly.';
  end if;
  if p_role not in ('hunter', 'hider', 'unassigned') then
    raise exception 'Invalid role.';
  end if;
  update public.game_members set role = p_role
   where game_id = p_game and user_id = p_user and status = 'active';
  if not found then
    raise exception 'That player is not in this lobby.';
  end if;
end;
$$;

create or replace function public.start_game(p_game uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := public.assert_active_user();
  g public.games%rowtype;
  v_count int;
  v_hunters int;
  r record;
begin
  select * into g from public.games where id = p_game for update;
  if not found or g.host_id <> v_user then
    raise exception 'Only the host can start the game.';
  end if;
  if g.status <> 'lobby' then
    raise exception 'This game is not in the lobby.';
  end if;

  select count(*) into v_count from public.game_members where game_id = p_game and status = 'active';
  if v_count < g.min_players then
    raise exception 'At least % players are needed to start (currently %).', g.min_players, v_count;
  end if;
  if v_count <= g.hunter_count then
    raise exception 'There must be at least one hider.';
  end if;
  if exists (select 1 from public.game_members where game_id = p_game and status = 'active' and not is_ready) then
    raise exception 'Every player must be ready before the game can start.';
  end if;

  if g.hunter_selection = 'random' then
    update public.game_members set role = 'hider' where game_id = p_game and status = 'active';
    update public.game_members set role = 'hunter'
     where game_id = p_game and user_id in (
       select user_id from public.game_members
        where game_id = p_game and status = 'active'
        order by random() limit g.hunter_count
     );
  else
    select count(*) into v_hunters from public.game_members
     where game_id = p_game and status = 'active' and role = 'hunter';
    if v_hunters <> g.hunter_count then
      raise exception 'Assign exactly % hunter(s) before starting (currently %).', g.hunter_count, v_hunters;
    end if;
    update public.game_members set role = 'hider'
     where game_id = p_game and status = 'active' and role <> 'hunter';
  end if;

  update public.games
     set status = 'active', started_at = now(), ends_at = now() + make_interval(mins => g.duration_minutes)
   where id = p_game;

  for r in select user_id, role from public.game_members where game_id = p_game and status = 'active' loop
    perform public.notify(r.user_id, 'game_started', 'The hunt is on',
      'You are a ' || upper(r.role) || ' in "' || g.name || '".', '/game/' || g.code);
  end loop;
end;
$$;

create or replace function public.end_game(p_game uuid, p_winner text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := public.assert_active_user();
  g public.games%rowtype;
begin
  select * into g from public.games where id = p_game for update;
  if not found or g.host_id <> v_user then
    raise exception 'Only the host can end the game.';
  end if;
  if g.status = 'lobby' then
    update public.games set status = 'cancelled', end_reason = 'The host cancelled the game.', ended_at = now()
     where id = p_game;
    return;
  end if;
  if g.status <> 'active' then
    raise exception 'This game is not active.';
  end if;
  if p_winner is not null and p_winner not in ('hunters', 'hiders') then
    raise exception 'Invalid winner.';
  end if;
  perform public.finalize_game(p_game, p_winner,
    case when p_winner is null then 'The host ended the game with no winner.'
         else 'The host ended the game. ' || initcap(p_winner) || ' win.' end);
end;
$$;

create or replace function public.emergency_stop(p_game uuid, p_reason text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := auth.uid();
  g public.games%rowtype;
  v_reason text := left(coalesce(nullif(trim(p_reason), ''), 'No reason given'), 200);
begin
  if v_user is null then
    raise exception 'You must be signed in to do that.';
  end if;
  select * into g from public.games where id = p_game for update;
  if not found then
    raise exception 'Game not found.';
  end if;
  if not exists (
    select 1 from public.game_members
     where game_id = p_game and user_id = v_user and status in ('active', 'caught')
  ) then
    raise exception 'Only players in this game can trigger an emergency stop.';
  end if;
  if g.status = 'lobby' then
    update public.games set status = 'cancelled', end_reason = 'Emergency stop: ' || v_reason, ended_at = now()
     where id = p_game;
  elsif g.status = 'active' then
    perform public.finalize_game(p_game, null, 'Emergency stop: ' || v_reason);
  end if;
  if g.host_id <> v_user then
    perform public.notify(g.host_id, 'emergency', 'Emergency stop triggered', v_reason, '/game/' || g.code);
  end if;
end;
$$;

create or replace function public.check_game_timer(p_game uuid)
returns text language plpgsql security definer set search_path = '' as $$
declare
  g public.games%rowtype;
begin
  if not public.is_game_member(p_game) then
    raise exception 'You are not in this game.';
  end if;
  select * into g from public.games where id = p_game for update;
  if g.status = 'active' and g.ends_at is not null and now() >= g.ends_at then
    perform public.finalize_game(p_game, 'hiders', 'Time ran out. The hiders survived.');
    return 'ended';
  end if;
  return g.status;
end;
$$;

create or replace function public.report_catch(p_game uuid, p_hider uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := public.assert_active_user();
  g public.games%rowtype;
  v_id uuid;
  v_hunter_name text;
begin
  select * into g from public.games where id = p_game;
  if not found or g.status <> 'active' then
    raise exception 'Catches can only be reported during an active game.';
  end if;
  if g.ends_at is not null and now() >= g.ends_at then
    raise exception 'Time has run out for this game.';
  end if;
  if not exists (
    select 1 from public.game_members
     where game_id = p_game and user_id = v_user and role = 'hunter' and status = 'active'
  ) then
    raise exception 'Only hunters can report a catch.';
  end if;
  if not exists (
    select 1 from public.game_members
     where game_id = p_game and user_id = p_hider and role = 'hider' and status = 'active'
  ) then
    raise exception 'That player is not an active hider.';
  end if;
  if exists (
    select 1 from public.game_catches
     where game_id = p_game and hider_id = p_hider and status in ('pending', 'disputed')
  ) then
    raise exception 'A catch report for this player is already open.';
  end if;

  insert into public.game_catches (game_id, hunter_id, hider_id)
  values (p_game, v_user, p_hider) returning id into v_id;

  select username into v_hunter_name from public.profiles where id = v_user;
  perform public.notify(p_hider, 'catch_reported', 'Catch reported',
    v_hunter_name || ' says they caught you. Confirm or dispute it.', '/game/' || g.code);
  return v_id;
end;
$$;

create or replace function public.respond_catch(p_catch uuid, p_confirm boolean, p_reason text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := public.assert_active_user();
  c public.game_catches%rowtype;
  g public.games%rowtype;
begin
  select * into c from public.game_catches where id = p_catch for update;
  if not found or c.hider_id <> v_user then
    raise exception 'You can only respond to catches reported against you.';
  end if;
  if c.status <> 'pending' then
    raise exception 'This catch report has already been answered.';
  end if;
  select * into g from public.games where id = c.game_id;
  if g.status <> 'active' then
    raise exception 'This game is no longer active.';
  end if;

  if p_confirm then
    perform public.apply_catch(p_catch, 'confirmed');
  else
    update public.game_catches
       set status = 'disputed', dispute_reason = left(coalesce(nullif(trim(p_reason), ''), 'No reason given'), 300)
     where id = p_catch;
    perform public.notify(g.host_id, 'catch_disputed', 'Catch disputed',
      'A catch report needs your decision.', '/game/' || g.code);
    perform public.notify(c.hunter_id, 'catch_disputed', 'Catch disputed',
      'Your catch report was disputed. The host will decide.', '/game/' || g.code);
  end if;
end;
$$;

create or replace function public.resolve_catch(p_catch uuid, p_uphold boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := public.assert_active_user();
  c public.game_catches%rowtype;
  g public.games%rowtype;
begin
  select * into c from public.game_catches where id = p_catch for update;
  if not found then
    raise exception 'Catch report not found.';
  end if;
  select * into g from public.games where id = c.game_id;
  if g.host_id <> v_user then
    raise exception 'Only the host can resolve disputes.';
  end if;
  if c.status <> 'disputed' then
    raise exception 'This catch report is not in dispute.';
  end if;
  if g.status <> 'active' then
    raise exception 'This game is no longer active.';
  end if;

  if p_uphold then
    perform public.apply_catch(p_catch, 'upheld');
  else
    update public.game_catches set status = 'rejected', resolved_at = now() where id = p_catch;
  end if;
  perform public.notify(c.hunter_id, 'catch_resolved', 'Dispute resolved',
    case when p_uphold then 'The host upheld your catch.' else 'The host rejected your catch.' end, '/game/' || g.code);
  perform public.notify(c.hider_id, 'catch_resolved', 'Dispute resolved',
    case when p_uphold then 'The host upheld the catch. You are out.' else 'The host rejected the catch. Keep hiding.' end,
    '/game/' || g.code);
end;
$$;

-- ---------------------------------------------------------------------------
-- Function privileges
-- ---------------------------------------------------------------------------

revoke execute on all functions in schema public from public, anon, authenticated;

grant execute on function public.is_game_member(uuid) to anon, authenticated;
grant execute on function public.create_game(text, text, int, int, int, int, text, boolean, text, double precision, double precision, int) to authenticated;
grant execute on function public.join_game(text) to authenticated;
grant execute on function public.leave_game(uuid) to authenticated;
grant execute on function public.set_ready(uuid, boolean) to authenticated;
grant execute on function public.kick_player(uuid, uuid) to authenticated;
grant execute on function public.assign_role(uuid, uuid, text) to authenticated;
grant execute on function public.start_game(uuid) to authenticated;
grant execute on function public.end_game(uuid, text) to authenticated;
grant execute on function public.emergency_stop(uuid, text) to authenticated;
grant execute on function public.check_game_timer(uuid) to authenticated;
grant execute on function public.report_catch(uuid, uuid) to authenticated;
grant execute on function public.respond_catch(uuid, boolean, text) to authenticated;
grant execute on function public.resolve_catch(uuid, boolean) to authenticated;

-- ---------------------------------------------------------------------------
-- Realtime
-- ---------------------------------------------------------------------------

alter publication supabase_realtime add table public.games, public.game_members, public.game_catches, public.notifications;

-- ---------------------------------------------------------------------------
-- Seed data
-- ---------------------------------------------------------------------------

insert into public.achievements (id, name, description, icon) values
  ('first_game', 'Rookie', 'Complete your first game.', 'flag'),
  ('first_win', 'Victor', 'Win your first game.', 'trophy'),
  ('apex_hunter', 'Apex Hunter', 'Win a game as a Hunter.', 'crosshair'),
  ('ghost', 'Ghost', 'Win as a Hider without being caught.', 'ghost'),
  ('first_catch', 'Tracker', 'Land your first confirmed digital catch.', 'target'),
  ('tracker_5', 'Bloodhound', 'Land 5 confirmed digital catches.', 'radar'),
  ('veteran_10', 'Veteran', 'Complete 10 games.', 'shield'),
  ('champion_10', 'Champion', 'Win 10 games.', 'crown');

insert into public.announcements (title, body, category, is_pinned, author_email) values
  ('MANHUNT is live',
   'Create a game, draw your play area on the map, share the 6-character code and start hunting. Public lobbies appear in the Join Game browser for anyone nearby.',
   'news', true, 'system'),
  ('Digital catches with confirmation',
   'Hunters now report catches digitally. The hider confirms or disputes, and disputes go to the host for a final call. No physical contact is ever required.',
   'feature', false, 'system'),
  ('Safety first: play-area boundaries only',
   'MANHUNT never shares your live location. Only the agreed play-area boundary is shown. Any player can trigger an emergency stop at any time to end the game safely.',
   'notice', false, 'system');

commit;
