-- Langargah: requests (deals) between trader and owner, and trips (sail -> delivery)
set search_path to public;

alter table public.listing_contacts add column if not exists support_name text, add column if not exists support_phone text;
alter table public.messages add column if not exists kind text not null default 'text';

create table if not exists public.trips (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.listings(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  status text not null default 'open' check (status in ('open','sailing','delivered')),
  created_at timestamptz not null default now(),
  started_at timestamptz,
  delivered_at timestamptz,
  photo_url text,
  delivery_phone text
);
create unique index if not exists trips_one_open on public.trips(listing_id) where status = 'open';
create unique index if not exists trips_one_sailing on public.trips(listing_id) where status = 'sailing';
create index if not exists trips_owner_idx on public.trips(owner_id);

create table if not exists public.deals (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips(id) on delete cascade,
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  trader_id uuid not null references auth.users(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending','confirmed','declined','cancelled')),
  trader_ok_at timestamptz,
  owner_ok_at timestamptz,
  confirmed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (conversation_id, trip_id)
);
create index if not exists deals_trader_idx on public.deals(trader_id);
create index if not exists deals_trip_idx on public.deals(trip_id);

alter table public.trips enable row level security;
alter table public.deals enable row level security;
drop policy if exists "trips read" on public.trips;
create policy "trips read" on public.trips for select using (
  owner_id = (select auth.uid())
  or exists (select 1 from public.deals d where d.trip_id = trips.id and d.trader_id = (select auth.uid()))
  or (select public.is_current_user_admin()));
drop policy if exists "deals read" on public.deals;
create policy "deals read" on public.deals for select using (
  trader_id = (select auth.uid()) or owner_id = (select auth.uid()) or (select public.is_current_user_admin()));

-- chat stays open for confirmed requests until delivery
create or replace function public.chat_open(p_conv uuid) returns boolean
language sql stable security definer set search_path to 'public' as $$
  select exists (select 1 from conversations c join listings l on l.id = c.listing_id where c.id = p_conv and l.active)
      or exists (select 1 from deals d join trips t on t.id = d.trip_id
                 where d.conversation_id = p_conv and d.status = 'confirmed' and t.status in ('open','sailing'));
$$;

create or replace function public.send_message(p_conv uuid, p_body text)
returns bigint language plpgsql security definer set search_path to 'public' as $function$
declare uid uuid := auth.uid(); c conversations%rowtype; mid bigint; body text := btrim(coalesce(p_body, ''));
begin
  if uid is null then raise exception 'not_authenticated'; end if;
  select * into c from conversations where id = p_conv and (trader_id = uid or owner_id = uid);
  if c.id is null then raise exception 'forbidden'; end if;
  if not chat_open(c.id) then raise exception 'listing_inactive'; end if;
  if char_length(body) < 1 or char_length(body) > 2000 then raise exception 'bad_message'; end if;
  if (select count(*) from messages where sender_id = uid and created_at > now() - interval '1 minute') >= 30 then
    raise exception 'rate_limited'; end if;
  insert into messages (conversation_id, sender_id, recipient_id, body)
    values (c.id, uid, case when uid = c.trader_id then c.owner_id else c.trader_id end, body) returning id into mid;
  update conversations set last_message_at = now() where id = c.id;
  return mid;
end $function$;

-- internal: system line in a conversation (sender = actor)
create or replace function public._sys_msg(p_conv uuid, p_sender uuid, p_kind text, p_body text)
returns void language plpgsql security definer set search_path to 'public' as $$
declare c conversations%rowtype;
begin
  select * into c from conversations where id = p_conv;
  insert into messages (conversation_id, sender_id, recipient_id, body, kind)
    values (c.id, p_sender, case when p_sender = c.trader_id then c.owner_id else c.trader_id end, p_body, p_kind);
  update conversations set last_message_at = now() where id = c.id;
end $$;
revoke all on function public._sys_msg(uuid, uuid, text, text) from public, anon, authenticated;

create or replace function public.deal_state(p_conv uuid)
returns json language plpgsql security definer set search_path to 'public' as $$
declare uid uuid := auth.uid(); c conversations%rowtype; l listings%rowtype; d deals%rowtype; t trips%rowtype; lc listing_contacts%rowtype;
begin
  select * into c from conversations where id = p_conv and (trader_id = uid or owner_id = uid);
  if c.id is null then raise exception 'forbidden'; end if;
  select * into l from listings where id = c.listing_id;
  select d2.* into d from deals d2 join trips t2 on t2.id = d2.trip_id
    where d2.conversation_id = c.id
    order by (t2.status in ('open','sailing')) desc, d2.created_at desc limit 1;
  if d.id is not null then select * into t from trips where id = d.trip_id; end if;
  -- a delivered trip only stays visible until the vessel starts a new round
  if t.id is not null and t.status = 'delivered' and (l.active or d.status <> 'confirmed') then d := null; t := null; end if;
  select * into lc from listing_contacts where listing_id = l.id;
  return json_build_object(
    'me', case when uid = c.owner_id then 'owner' else 'trader' end,
    'listing_active', l.active,
    'vessel', l.vessel_name,
    'position', l.position,
    'status', coalesce(d.status, 'none'),
    'trader_ok', d.trader_ok_at is not null,
    'owner_ok', d.owner_ok_at is not null,
    'trip_status', t.status,
    'can_chat', chat_open(c.id),
    'support', case when d.status = 'confirmed' then json_build_object('name', lc.support_name, 'phone', lc.support_phone) end,
    'location', case when d.status = 'confirmed' and t.status in ('open','sailing') and l.lat is not null
                  then json_build_object('lat', l.lat, 'lon', l.lon, 'at', l.loc_at) end,
    'photo', case when d.status = 'confirmed' then t.photo_url end,
    'delivery', case when d.status = 'confirmed' and t.status = 'delivered' then json_build_object('phone', t.delivery_phone, 'at', t.delivered_at) end);
end $$;

create or replace function public.deal_agree(p_conv uuid)
returns json language plpgsql security definer set search_path to 'public' as $$
declare uid uuid := auth.uid(); c conversations%rowtype; l listings%rowtype; tid uuid; d deals%rowtype; became boolean := false;
begin
  select * into c from conversations where id = p_conv and (trader_id = uid or owner_id = uid);
  if c.id is null then raise exception 'forbidden'; end if;
  select * into l from listings where id = c.listing_id;
  if not l.active then raise exception 'listing_inactive'; end if;
  if exists (select 1 from trips where listing_id = l.id and status = 'sailing') then raise exception 'trip_sailing'; end if;
  select id into tid from trips where listing_id = l.id and status = 'open';
  if tid is null then
    insert into trips (listing_id, owner_id) values (l.id, l.owner_id) returning id into tid;
  end if;
  insert into deals (trip_id, conversation_id, trader_id, owner_id) values (tid, c.id, c.trader_id, c.owner_id)
    on conflict (conversation_id, trip_id) do nothing;
  select * into d from deals where conversation_id = c.id and trip_id = tid for update;
  if d.status = 'confirmed' then return json_build_object('confirmed', false, 'state', deal_state(p_conv)); end if;
  if d.status in ('declined','cancelled') then
    update deals set status = 'pending', trader_ok_at = null, owner_ok_at = null, updated_at = now() where id = d.id;
  end if;
  if uid = c.trader_id then update deals set trader_ok_at = now(), updated_at = now() where id = d.id;
  else update deals set owner_ok_at = now(), updated_at = now() where id = d.id; end if;
  perform _sys_msg(c.id, uid, 'sys_agree', '✓ توافق را تأیید کرد');
  select * into d from deals where id = d.id;
  if d.trader_ok_at is not null and d.owner_ok_at is not null then
    update deals set status = 'confirmed', confirmed_at = now(), updated_at = now() where id = d.id;
    became := true;
    perform _sys_msg(c.id, uid, 'sys_confirmed', '🤝 درخواست ثبت شد');
  end if;
  return json_build_object('confirmed', became, 'state', deal_state(p_conv));
end $$;

create or replace function public.deal_unagree(p_conv uuid)
returns json language plpgsql security definer set search_path to 'public' as $$
declare uid uuid := auth.uid(); c conversations%rowtype; d deals%rowtype;
begin
  select * into c from conversations where id = p_conv and (trader_id = uid or owner_id = uid);
  if c.id is null then raise exception 'forbidden'; end if;
  select d2.* into d from deals d2 join trips t on t.id = d2.trip_id
    where d2.conversation_id = c.id and t.status = 'open' and d2.status = 'pending' for update of d2;
  if d.id is not null then
    if uid = c.trader_id then update deals set trader_ok_at = null, updated_at = now() where id = d.id;
    else update deals set owner_ok_at = null, updated_at = now() where id = d.id; end if;
    perform _sys_msg(c.id, uid, 'sys_unagree', 'تأیید توافق را لغو کرد');
  end if;
  return deal_state(p_conv);
end $$;

create or replace function public.deal_decline(p_conv uuid)
returns json language plpgsql security definer set search_path to 'public' as $$
declare uid uuid := auth.uid(); c conversations%rowtype; d deals%rowtype;
begin
  select * into c from conversations where id = p_conv and (trader_id = uid or owner_id = uid);
  if c.id is null then raise exception 'forbidden'; end if;
  select d2.* into d from deals d2 join trips t on t.id = d2.trip_id
    where d2.conversation_id = c.id and t.status = 'open' and d2.status = 'pending' for update of d2;
  if d.id is not null then
    update deals set status = 'declined', trader_ok_at = null, owner_ok_at = null, updated_at = now() where id = d.id;
  end if;
  perform _sys_msg(c.id, uid, 'sys_decline', '✕ توافق نشد');
  return deal_state(p_conv);
end $$;

create or replace function public.deal_cancel(p_conv uuid)
returns json language plpgsql security definer set search_path to 'public' as $$
declare uid uuid := auth.uid(); c conversations%rowtype; d deals%rowtype;
begin
  select * into c from conversations where id = p_conv and (trader_id = uid or owner_id = uid);
  if c.id is null then raise exception 'forbidden'; end if;
  select d2.* into d from deals d2 join trips t on t.id = d2.trip_id
    where d2.conversation_id = c.id and t.status = 'open' and d2.status = 'confirmed' for update of d2;
  if d.id is null then raise exception 'cannot_cancel'; end if;
  update deals set status = 'cancelled', updated_at = now() where id = d.id;
  perform _sys_msg(c.id, uid, 'sys_cancel', '✕ درخواست لغو شد');
  return deal_state(p_conv);
end $$;

-- owner: the vessel is full and ready to sail (turns the vessel off)
create or replace function public.trip_sail(p_photo text default null)
returns json language plpgsql security definer set search_path to 'public' as $$
declare uid uuid := auth.uid(); l listings%rowtype; t trips%rowtype; convs uuid[];
begin
  if uid is null then raise exception 'not_authenticated'; end if;
  select * into l from listings where owner_id = uid;
  if l.id is null then raise exception 'not_found'; end if;
  update listings set active = false where id = l.id;
  select * into t from trips where listing_id = l.id and status = 'open';
  if t.id is null then return json_build_object('trip_id', null, 'conversations', '[]'::json); end if;
  update deals set status = 'cancelled', updated_at = now() where trip_id = t.id and status = 'pending';
  select array_agg(conversation_id) into convs from deals where trip_id = t.id and status = 'confirmed';
  if convs is null then
    delete from trips where id = t.id;
    return json_build_object('trip_id', null, 'conversations', '[]'::json);
  end if;
  update trips set status = 'sailing', started_at = now(), photo_url = nullif(btrim(coalesce(p_photo, '')), '') where id = t.id;
  perform _sys_msg(x, uid, 'sys_sail', '⚓ لنج تکمیل شد و آمادهٔ حرکت است') from unnest(convs) x;
  return json_build_object('trip_id', t.id, 'conversations', to_json(convs));
end $$;

-- owner: cargo is ready for delivery; closes the trip
create or replace function public.trip_deliver(p_phone text)
returns json language plpgsql security definer set search_path to 'public' as $$
declare uid uuid := auth.uid(); t trips%rowtype; convs uuid[]; ph text := btrim(coalesce(p_phone, ''));
begin
  if uid is null then raise exception 'not_authenticated'; end if;
  if char_length(ph) < 5 or char_length(ph) > 30 then raise exception 'bad_phone'; end if;
  select * into t from trips where owner_id = uid and status = 'sailing' order by started_at desc limit 1 for update;
  if t.id is null then raise exception 'no_trip'; end if;
  select array_agg(conversation_id) into convs from deals where trip_id = t.id and status = 'confirmed';
  update trips set status = 'delivered', delivered_at = now(), delivery_phone = ph where id = t.id;
  perform _sys_msg(x, uid, 'sys_deliver', '📦 بار شما آمادهٔ تحویل است. برای تحویل با این شماره تماس بگیرید: ' || chr(8294) || ph || chr(8297)) from unnest(coalesce(convs, '{}'::uuid[])) x;
  return json_build_object('trip_id', t.id, 'conversations', to_json(coalesce(convs, '{}'::uuid[])));
end $$;

-- owner: current round (open or sailing) with the traders who have a confirmed request
create or replace function public.my_trip()
returns json language plpgsql security definer set search_path to 'public' as $$
declare uid uuid := auth.uid(); l listings%rowtype; t trips%rowtype;
begin
  if uid is null then raise exception 'not_authenticated'; end if;
  select * into l from listings where owner_id = uid;
  if l.id is null then return null; end if;
  select * into t from trips where listing_id = l.id and status in ('open','sailing') order by (status = 'sailing') desc, created_at desc limit 1;
  if t.id is null then return json_build_object('trip', null, 'listing_active', l.active); end if;
  return json_build_object('listing_active', l.active, 'trip', json_build_object(
    'id', t.id, 'status', t.status, 'started_at', t.started_at,
    'traders', coalesce((select json_agg(json_build_object('conversation_id', d.conversation_id, 'name', p.full_name, 'company', p.company) order by d.confirmed_at)
                from deals d join profiles p on p.id = d.trader_id where d.trip_id = t.id and d.status = 'confirmed'), '[]'::json)));
end $$;

-- trader: cargo with a confirmed request (open, sailing, or delivered in the last 30 days)
create or replace function public.my_cargo()
returns json language plpgsql security definer set search_path to 'public' as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'not_authenticated'; end if;
  return (select coalesce(json_agg(x order by x.live desc, x.sort_at desc), '[]'::json) from (
    select d.id as deal_id, d.conversation_id, t.status as trip_status, (t.status <> 'delivered') as live,
      coalesce(t.delivered_at, t.started_at, d.confirmed_at) as sort_at,
      l.vessel_name, l.photo_url, l.position, l.destination, l.country, p.full_name as owner_name,
      d.confirmed_at, t.started_at, t.delivered_at, t.photo_url as trip_photo, t.delivery_phone,
      lc.support_name, lc.support_phone,
      case when t.status <> 'delivered' then l.lat end as lat,
      case when t.status <> 'delivered' then l.lon end as lon,
      case when t.status <> 'delivered' then l.loc_at end as loc_at
    from deals d
    join trips t on t.id = d.trip_id
    join listings l on l.id = t.listing_id
    join profiles p on p.id = d.owner_id
    left join listing_contacts lc on lc.listing_id = l.id
    where d.trader_id = uid and d.status = 'confirmed'
      and (t.status in ('open','sailing') or t.delivered_at > now() - interval '30 days')) x);
end $$;

grant execute on function public.deal_state(uuid), public.deal_agree(uuid), public.deal_unagree(uuid), public.deal_decline(uuid),
  public.deal_cancel(uuid), public.trip_sail(text), public.trip_deliver(text), public.my_trip(), public.my_cargo(), public.chat_open(uuid) to authenticated;
