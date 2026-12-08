-- Server-scored multiplayer mini-game rounds.
-- Apply after 0003_player_ability_inventory.sql.
-- Scores are written only by RPCs. Secrets are never returned to the client.

begin;

create table if not exists public.challenge_rounds (
  id uuid primary key default gen_random_uuid(),
  game_id uuid not null references public.games(id) on delete cascade,
  mini_game text not null check (mini_game in ('hide_seek','quick_quiz','memory_match','code_breaker','scavenger_clues')),
  status text not null default 'open' check (status in ('open','closed')),
  public_prompt jsonb not null,
  secret jsonb not null,
  started_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now(),
  closed_at timestamptz
);
create index if not exists challenge_rounds_game_idx on public.challenge_rounds (game_id, created_at desc);
create unique index if not exists challenge_rounds_one_open
  on public.challenge_rounds (game_id) where status = 'open';

create table if not exists public.challenge_results (
  round_id uuid not null references public.challenge_rounds(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  score integer not null check (score between 0 and 5),
  attempts integer not null default 1 check (attempts between 1 and 12),
  solved boolean not null default false,
  created_at timestamptz not null default now(),
  primary key (round_id, user_id)
);

create table if not exists public.challenge_ability_uses (
  round_id uuid not null references public.challenge_rounds(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  ability_id text not null check (ability_id in ('blackout','clone','scanner','shield')),
  effect text not null default '',
  created_at timestamptz not null default now(),
  primary key (round_id, user_id, ability_id)
);

alter table public.challenge_rounds enable row level security;
alter table public.challenge_results enable row level security;
alter table public.challenge_ability_uses enable row level security;
revoke all on public.challenge_rounds, public.challenge_results, public.challenge_ability_uses from anon, authenticated;
grant all on public.challenge_rounds, public.challenge_results, public.challenge_ability_uses to service_role;

create or replace function public.get_game_challenges(p_game uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v_user uuid := auth.uid();
  v_rounds jsonb;
begin
  if v_user is null then raise exception 'You must be signed in.'; end if;
  if not (
    public.is_game_member(p_game)
    or exists (select 1 from public.games g where g.id = p_game and (g.host_id = v_user or g.is_public))
  ) then
    raise exception 'You cannot view challenges for this game.';
  end if;

  select coalesce(jsonb_agg(row_to_json(x)::jsonb order by x.created_at desc), '[]'::jsonb)
  into v_rounds
  from (
    select
      r.id,
      r.mini_game,
      r.status,
      r.public_prompt,
      r.created_at,
      r.closed_at,
      coalesce((
        select jsonb_agg(jsonb_build_object(
          'userId', res.user_id,
          'username', case
            when exists (
              select 1 from public.challenge_ability_uses u
              where u.round_id = r.id and u.user_id = res.user_id and u.ability_id = 'blackout'
            ) and res.user_id <> v_user then 'Hidden player'
            else p.username
          end,
          'score', res.score,
          'solved', res.solved,
          'attempts', res.attempts
        ) order by res.score desc, res.created_at)
        from public.challenge_results res
        join public.profiles p on p.id = res.user_id
        where res.round_id = r.id
      ), '[]'::jsonb) as results,
      coalesce((
        select jsonb_agg(u.ability_id) from public.challenge_ability_uses u
        where u.round_id = r.id and u.user_id = v_user
      ), '[]'::jsonb) as my_abilities
    from public.challenge_rounds r
    where r.game_id = p_game
    order by r.created_at desc
    limit 8
  ) x;

  return jsonb_build_object('rounds', v_rounds);
end;
$$;

create or replace function public.start_challenge_round(p_game uuid, p_mini_game text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := public.assert_active_user();
  g public.games%rowtype;
  v_id uuid;
  v_public jsonb;
  v_secret jsonb;
  v_code text := '';
  v_chars text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  v_digits text := '';
  v_pool text := '23456789';
  i integer;
  r record;
begin
  if p_mini_game not in ('hide_seek','quick_quiz','memory_match','code_breaker','scavenger_clues') then
    raise exception 'Unknown mini-game.';
  end if;
  select * into g from public.games where id = p_game for update;
  if not found or g.host_id <> v_user then raise exception 'Only the host can start a challenge.'; end if;
  if g.status not in ('lobby','active') then raise exception 'Challenges can only run before the game ends.'; end if;
  if not coalesce(g.feature_settings -> 'miniGames', '[]'::jsonb) ? p_mini_game then
    raise exception 'That mini-game is not enabled for this game.';
  end if;
  if exists (select 1 from public.challenge_rounds where game_id = p_game and status = 'open') then
    raise exception 'Finish the open challenge before starting another.';
  end if;

  if p_mini_game = 'hide_seek' then
    v_secret := jsonb_build_object('room', floor(random() * 9)::int);
    v_public := jsonb_build_object('rooms', 9, 'instruction', 'Guess the virtual room. One guess.');
  elsif p_mini_game = 'quick_quiz' then
    v_public := jsonb_build_object('questions', jsonb_build_array(
      jsonb_build_object('q','Which planet is known as the Red Planet?','a', jsonb_build_array('Venus','Mars','Jupiter','Mercury')),
      jsonb_build_object('q','How many sides does a hexagon have?','a', jsonb_build_array('Five','Six','Seven','Eight')),
      jsonb_build_object('q','Which ocean is the largest?','a', jsonb_build_array('Atlantic','Indian','Arctic','Pacific')),
      jsonb_build_object('q','What is the chemical symbol for water?','a', jsonb_build_array('CO2','O2','H2O','NaCl')),
      jsonb_build_object('q','Which animal is the largest living mammal?','a', jsonb_build_array('Elephant','Blue whale','Giraffe','Orca'))
    ));
    v_secret := jsonb_build_object('correct', jsonb_build_array(1,1,3,2,1));
  elsif p_mini_game = 'memory_match' then
    v_secret := jsonb_build_object('sequence', jsonb_build_array('blue','purple','green','orange'));
    v_public := jsonb_build_object('sequence', jsonb_build_array('blue','purple','green','orange'), 'symbols', jsonb_build_array('blue','purple','green','orange'));
  elsif p_mini_game = 'code_breaker' then
    while length(v_digits) < 4 loop
      v_code := substr(v_pool, 1 + floor(random() * length(v_pool))::int, 1);
      if position(v_code in v_digits) = 0 then v_digits := v_digits || v_code; end if;
    end loop;
    v_secret := jsonb_build_object('code', v_digits);
    v_public := jsonb_build_object('length', 4, 'instruction', 'Four different digits. Each guess tells you how many are in the right place.');
  else
    v_public := jsonb_build_object('clues', jsonb_build_array(
      jsonb_build_object('q','I have keys but no locks, and space but no rooms. What am I?'),
      jsonb_build_object('q','What has a face and two hands but no arms or legs?'),
      jsonb_build_object('q','What gets wetter the more it dries?'),
      jsonb_build_object('q','What has many teeth but cannot bite?'),
      jsonb_build_object('q','What goes up but never comes down?')
    ));
    v_secret := jsonb_build_object('answers', jsonb_build_array('keyboard','clock','towel','comb','age'));
  end if;

  insert into public.challenge_rounds(game_id, mini_game, public_prompt, secret, started_by)
  values (p_game, p_mini_game, v_public, v_secret, v_user)
  returning id into v_id;

  for r in select user_id from public.game_members where game_id = p_game and status in ('active','caught') loop
    perform public.notify(r.user_id, 'challenge_started', 'Mini-game started',
      'The host started ' || replace(p_mini_game, '_', ' ') || '.', '/game/' || g.code);
  end loop;

  return jsonb_build_object('id', v_id, 'miniGame', p_mini_game, 'publicPrompt', v_public);
end;
$$;

create or replace function public.submit_challenge_answer(p_round uuid, p_answer jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := public.assert_active_user();
  rnd public.challenge_rounds%rowtype;
  v_score integer := 0;
  v_solved boolean := false;
  v_feedback text := '';
  v_attempts integer := 1;
  v_existing public.challenge_results%rowtype;
  i integer;
  v_guess text;
  v_code text;
  v_hits integer := 0;
  v_correct jsonb;
  v_answers jsonb;
  v_given jsonb;
begin
  if jsonb_typeof(p_answer) <> 'object' then raise exception 'Invalid answer.'; end if;
  select * into rnd from public.challenge_rounds where id = p_round for update;
  if not found or rnd.status <> 'open' then raise exception 'That challenge is not open.'; end if;
  if not exists (
    select 1 from public.game_members
    where game_id = rnd.game_id and user_id = v_user and status in ('active','caught')
  ) then raise exception 'Join the game before playing a challenge.'; end if;

  select * into v_existing from public.challenge_results where round_id = p_round and user_id = v_user;
  if found and rnd.mini_game <> 'code_breaker' then
    raise exception 'You have already submitted this challenge.';
  end if;
  if found and v_existing.solved then
    raise exception 'You already solved this challenge.';
  end if;
  if found and v_existing.attempts >= 8 then
    raise exception 'No guesses left.';
  end if;

  if rnd.mini_game = 'hide_seek' then
    if (p_answer ->> 'room') is null then raise exception 'Pick a room.'; end if;
    v_solved := (p_answer ->> 'room')::int = (rnd.secret ->> 'room')::int;
    v_score := case when v_solved then 0 else 5 end;
    v_feedback := case when v_solved then 'The seeker found that room.' else 'Wrong room. You escaped this round.' end;
    v_solved := not v_solved;
  elsif rnd.mini_game = 'quick_quiz' then
    v_correct := rnd.secret -> 'correct';
    v_given := p_answer -> 'answers';
    if jsonb_typeof(v_given) <> 'array' or jsonb_array_length(v_given) <> 5 then
      raise exception 'Answer all five questions.';
    end if;
    for i in 0..4 loop
      if (v_given ->> i)::int = (v_correct ->> i)::int then v_score := v_score + 1; end if;
    end loop;
    v_solved := v_score = 5;
    v_feedback := v_score || ' of 5 correct.';
  elsif rnd.mini_game = 'memory_match' then
    v_given := p_answer -> 'sequence';
    v_solved := v_given = (rnd.secret -> 'sequence');
    v_score := case when v_solved then 5 else 0 end;
    v_feedback := case when v_solved then 'Sequence matched.' else 'Sequence did not match.' end;
  elsif rnd.mini_game = 'code_breaker' then
    v_guess := p_answer ->> 'guess';
    v_code := rnd.secret ->> 'code';
    if v_guess is null or v_guess !~ '^[0-9]{4}$' then raise exception 'Enter a four-digit guess.'; end if;
    for i in 1..4 loop
      if substr(v_guess, i, 1) = substr(v_code, i, 1) then v_hits := v_hits + 1; end if;
    end loop;
    v_solved := v_hits = 4;
    v_score := case when v_solved then 5 else 0 end;
    v_feedback := case when v_solved then 'Code cracked.' else v_hits || ' digits are in the correct position.' end;
    v_attempts := coalesce(v_existing.attempts, 0) + 1;
  else
    v_answers := rnd.secret -> 'answers';
    v_given := p_answer -> 'answers';
    if jsonb_typeof(v_given) <> 'array' or jsonb_array_length(v_given) <> 5 then
      raise exception 'Answer all five clues.';
    end if;
    for i in 0..4 loop
      if lower(trim(v_given ->> i)) = lower(v_answers ->> i) then v_score := v_score + 1; end if;
    end loop;
    v_solved := v_score = 5;
    v_feedback := v_score || ' of 5 clues solved.';
  end if;

  insert into public.challenge_results(round_id, user_id, score, attempts, solved)
  values (p_round, v_user, v_score, v_attempts, v_solved)
  on conflict (round_id, user_id) do update
    set score = excluded.score, attempts = excluded.attempts, solved = excluded.solved;

  return jsonb_build_object('score', v_score, 'solved', v_solved, 'feedback', v_feedback, 'attempts', v_attempts);
end;
$$;

create or replace function public.close_challenge_round(p_round uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := public.assert_active_user();
  rnd public.challenge_rounds%rowtype;
begin
  select * into rnd from public.challenge_rounds where id = p_round for update;
  if not found then raise exception 'Challenge not found.'; end if;
  if not exists (select 1 from public.games g where g.id = rnd.game_id and g.host_id = v_user) then
    raise exception 'Only the host can close a challenge.';
  end if;
  update public.challenge_rounds set status = 'closed', closed_at = now() where id = p_round and status = 'open';
end;
$$;

create or replace function public.use_challenge_ability(p_round uuid, p_ability text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := public.assert_active_user();
  rnd public.challenge_rounds%rowtype;
  g public.games%rowtype;
  v_effect text := '';
  v_quantity integer;
begin
  if p_ability not in ('blackout','clone','scanner','shield') then raise exception 'Unknown ability.'; end if;
  select * into rnd from public.challenge_rounds where id = p_round for update;
  if not found or rnd.status <> 'open' then raise exception 'That challenge is not open.'; end if;
  select * into g from public.games where id = rnd.game_id;
  if not coalesce(g.feature_settings -> 'abilities', '[]'::jsonb) ? p_ability then
    raise exception 'That ability is not enabled for this game.';
  end if;
  if not exists (
    select 1 from public.game_members where game_id = rnd.game_id and user_id = v_user and status in ('active','caught')
  ) then raise exception 'Join the game before using an ability.'; end if;
  if exists (
    select 1 from public.challenge_ability_uses where round_id = p_round and user_id = v_user and ability_id = p_ability
  ) then raise exception 'You already used that ability in this challenge.'; end if;

  update public.player_abilities set quantity = quantity - 1, updated_at = now()
   where user_id = v_user and ability_id = p_ability and quantity > 0
   returning quantity into v_quantity;
  if not found then raise exception 'You do not own this ability.'; end if;

  if p_ability = 'scanner' then
    v_effect := case rnd.mini_game
      when 'hide_seek' then 'Scanner hint: the room number is ' || (((rnd.secret ->> 'room')::int) + 1) || '.'
      when 'quick_quiz' then 'Scanner hint: question 1 answer is option ' || (((rnd.secret #>> '{correct,0}')::int) + 1) || '.'
      when 'memory_match' then 'Scanner hint: the first symbol is ' || (rnd.secret #>> '{sequence,0}') || '.'
      when 'code_breaker' then 'Scanner hint: the first digit is ' || substr(rnd.secret ->> 'code', 1, 1) || '.'
      else 'Scanner hint: the first clue answers to ' || (rnd.secret #>> '{answers,0}') || '.'
    end;
  elsif p_ability = 'blackout' then
    v_effect := 'Your name is hidden on this challenge scoreboard.';
  elsif p_ability = 'clone' then
    v_effect := 'A virtual decoy is marked on your challenge entry. It does not change the score.';
  else
    v_effect := 'Shield is armed for this virtual challenge only. It does not affect the real-world game.';
  end if;

  insert into public.challenge_ability_uses(round_id, user_id, ability_id, effect)
  values (p_round, v_user, p_ability, v_effect);

  return jsonb_build_object('ability', p_ability, 'effect', v_effect, 'remaining', v_quantity);
end;
$$;

revoke execute on function public.get_game_challenges(uuid) from public, anon, authenticated;
revoke execute on function public.start_challenge_round(uuid, text) from public, anon, authenticated;
revoke execute on function public.submit_challenge_answer(uuid, jsonb) from public, anon, authenticated;
revoke execute on function public.close_challenge_round(uuid) from public, anon, authenticated;
revoke execute on function public.use_challenge_ability(uuid, text) from public, anon, authenticated;
grant execute on function public.get_game_challenges(uuid) to authenticated;
grant execute on function public.start_challenge_round(uuid, text) to authenticated;
grant execute on function public.submit_challenge_answer(uuid, jsonb) to authenticated;
grant execute on function public.close_challenge_round(uuid) to authenticated;
grant execute on function public.use_challenge_ability(uuid, text) to authenticated;

commit;
