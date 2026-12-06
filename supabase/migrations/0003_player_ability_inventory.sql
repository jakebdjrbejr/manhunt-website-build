-- Persistent player ability inventory and token purchases.
begin;

create table if not exists public.player_abilities (
  user_id uuid not null references public.profiles(id) on delete cascade,
  ability_id text not null check (ability_id in ('blackout','clone','scanner','shield')),
  quantity integer not null default 0 check (quantity >= 0),
  updated_at timestamptz not null default now(),
  primary key (user_id, ability_id)
);

alter table public.player_abilities enable row level security;
revoke all on public.player_abilities from anon, authenticated;
grant select on public.player_abilities to authenticated;
drop policy if exists player_abilities_select_own on public.player_abilities;
create policy player_abilities_select_own on public.player_abilities
  for select to authenticated using (user_id = auth.uid());

create or replace function public.get_player_game_config()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v_config jsonb;
  v_abilities jsonb;
begin
  if auth.uid() is null then raise exception 'You must be signed in.'; end if;
  select config into v_config from public.dev_game_config where id = true;
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', a.value ->> 'id',
    'name', a.value ->> 'name',
    'description', a.value ->> 'description',
    'enabled', coalesce((a.value ->> 'enabled')::boolean, false),
    'cost', coalesce((a.value ->> 'cost')::integer, 0),
    'cooldownSeconds', coalesce((a.value ->> 'cooldownSeconds')::integer, 0)
  ) order by a.ordinality), '[]'::jsonb)
  into v_abilities
  from jsonb_array_elements(coalesce(v_config -> 'abilities', '[]'::jsonb)) with ordinality as a(value, ordinality);
  return jsonb_build_object('abilities', v_abilities);
end;
$$;

create or replace function public.purchase_game_ability(p_ability text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := public.assert_active_user();
  v_ability jsonb;
  v_cost integer;
  v_balance integer;
  v_quantity integer;
begin
  if p_ability not in ('blackout','clone','scanner','shield') then
    raise exception 'Unknown ability.';
  end if;
  select item.value into v_ability
    from public.dev_game_config c,
         jsonb_array_elements(c.config -> 'abilities') as item(value)
   where c.id = true and item.value ->> 'id' = p_ability;
  if v_ability is null or not coalesce((v_ability ->> 'enabled')::boolean, false) then
    raise exception 'This ability is not currently available.';
  end if;
  v_cost := coalesce((v_ability ->> 'cost')::integer, 0);
  if v_cost < 0 or v_cost > 10000 then raise exception 'Invalid ability price.'; end if;

  update public.profiles set tokens = tokens - v_cost
   where id = v_user and tokens >= v_cost
   returning tokens into v_balance;
  if not found then raise exception 'Not enough tokens to purchase this ability.'; end if;

  insert into public.player_abilities(user_id, ability_id, quantity, updated_at)
  values (v_user, p_ability, 1, now())
  on conflict (user_id, ability_id) do update
    set quantity = public.player_abilities.quantity + 1, updated_at = now()
  returning quantity into v_quantity;

  return jsonb_build_object('tokens', v_balance, 'quantity', v_quantity);
end;
$$;

create or replace function public.consume_game_ability(p_ability text)
returns integer language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := public.assert_active_user();
  v_quantity integer;
begin
  if p_ability not in ('blackout','clone','scanner','shield') then raise exception 'Unknown ability.'; end if;
  update public.player_abilities set quantity = quantity - 1, updated_at = now()
   where user_id = v_user and ability_id = p_ability and quantity > 0
   returning quantity into v_quantity;
  if not found then raise exception 'You do not own this ability.'; end if;
  return v_quantity;
end;
$$;

revoke execute on function public.get_player_game_config() from public, anon, authenticated;
revoke execute on function public.purchase_game_ability(text) from public, anon, authenticated;
revoke execute on function public.consume_game_ability(text) from public, anon, authenticated;
grant execute on function public.get_player_game_config() to authenticated;
grant execute on function public.purchase_game_ability(text) to authenticated;
grant execute on function public.consume_game_ability(text) to authenticated;

commit;
