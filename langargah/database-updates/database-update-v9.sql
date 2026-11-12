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
-- Langargah: cargo ledger ("دفتر بار") — every consignment gets a code like 27-04
--   code is reserved when a request is confirmed in chat; pieces are counted when the cargo is handed to the vessel;
--   delivery at the destination can be partial; each trader's file closes when their cargo is fully delivered.
-- Run after 006_deals_trips.sql
set search_path to public;

alter table public.trips add column if not exists seq int,
  add column if not exists origin text, add column if not exists destination text,
  add column if not exists item_counter int not null default 0;
update public.trips t set seq = x.n from (
  select id, row_number() over (partition by owner_id order by created_at) as n from public.trips) x
  where x.id = t.id and t.seq is null;
update public.trips t set origin = l.position, destination = l.destination
  from public.listings l where l.id = t.listing_id and t.origin is null;
create unique index if not exists trips_owner_seq on public.trips(owner_id, seq);

create table if not exists public.cargo_items (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  deal_id uuid unique references public.deals(id) on delete set null,
  trader_id uuid references auth.users(id) on delete set null,
  seq int not null,
  code text not null,
  name text not null,
  phone text,
  description text,
  pieces int check (pieces is null or pieces between 1 and 100000),
  delivered_pieces int not null default 0,
  freight text,
  freight_paid boolean not null default false,
  status text not null default 'reserved' check (status in ('reserved','received','delivered')),
  recipient text,
  photo_url text,
  received_at timestamptz,
  delivered_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (trip_id, seq)
);
create index if not exists cargo_owner_idx on public.cargo_items(owner_id);
create index if not exists cargo_trader_idx on public.cargo_items(trader_id);
create index if not exists cargo_code_idx on public.cargo_items(owner_id, code);

alter table public.cargo_items enable row level security;
drop policy if exists "cargo read" on public.cargo_items;
create policy "cargo read" on public.cargo_items for select using (
  owner_id = (select auth.uid()) or trader_id = (select auth.uid()) or (select public.is_current_user_admin()));

-- ---------- internal helpers ----------
create or replace function public._new_trip(p_listing uuid) returns uuid
language plpgsql security definer set search_path to 'public' as $$
declare l listings%rowtype; tid uuid; n int;
begin
  select * into l from listings where id = p_listing;
  select coalesce(max(seq), 0) + 1 into n from trips where owner_id = l.owner_id;
  insert into trips (listing_id, owner_id, seq, origin, destination)
    values (l.id, l.owner_id, n, l.position, l.destination) returning id into tid;
  return tid;
end $$;

create or replace function public._new_item(p_trip uuid, p_name text, p_phone text, p_deal uuid, p_trader uuid)
returns cargo_items language plpgsql security definer set search_path to 'public' as $$
declare t trips%rowtype; it cargo_items%rowtype;
begin
  update trips set item_counter = item_counter + 1 where id = p_trip returning * into t;
  insert into cargo_items (trip_id, owner_id, deal_id, trader_id, seq, code, name, phone)
    values (t.id, t.owner_id, p_deal, p_trader, t.item_counter, t.seq || '-' || lpad(t.item_counter::text, 2, '0'),
            coalesce(nullif(btrim(p_name), ''), '—'), nullif(btrim(coalesce(p_phone, '')), ''))
    returning * into it;
  return it;
end $$;

create or replace function public._bidi(p text) returns text language sql immutable as $$ select chr(8294) || p || chr(8297) $$;

create or replace function public._item_json(it cargo_items) returns json
language sql stable security definer set search_path to 'public' as $$
  select json_build_object('id', it.id, 'trip_id', it.trip_id, 'code', it.code, 'seq', it.seq, 'name', it.name, 'phone', it.phone,
    'description', it.description, 'pieces', it.pieces, 'delivered_pieces', it.delivered_pieces,
    'freight', it.freight, 'freight_paid', it.freight_paid, 'status', it.status, 'recipient', it.recipient, 'photo_url', it.photo_url,
    'received_at', it.received_at, 'delivered_at', it.delivered_at, 'created_at', it.created_at,
    'from_app', it.deal_id is not null,
    'conversation_id', (select conversation_id from deals where id = it.deal_id),
    'trip_seq', (select seq from trips where id = it.trip_id),
    'trip_status', (select status from trips where id = it.trip_id));
$$;

revoke all on function public._new_trip(uuid), public._new_item(uuid, text, text, uuid, uuid), public._item_json(cargo_items)
  from public, anon, authenticated;

-- ---------- chat stays open until the trader's own cargo is delivered ----------
create or replace function public.chat_open(p_conv uuid) returns boolean
language sql stable security definer set search_path to 'public' as $$
  select exists (select 1 from conversations c join listings l on l.id = c.listing_id where c.id = p_conv and l.active)
      or exists (select 1 from deals d join trips t on t.id = d.trip_id
                 where d.conversation_id = p_conv and d.status = 'confirmed' and t.status in ('open','sailing'))
      or exists (select 1 from deals d join trips t on t.id = d.trip_id join cargo_items i on i.deal_id = d.id
                 where d.conversation_id = p_conv and d.status = 'confirmed' and t.status = 'delivered' and i.status <> 'delivered');
$$;

create or replace function public.deal_state(p_conv uuid)
returns json language plpgsql security definer set search_path to 'public' as $$
declare uid uuid := auth.uid(); c conversations%rowtype; l listings%rowtype; d deals%rowtype; t trips%rowtype;
  lc listing_contacts%rowtype; it cargo_items%rowtype;
begin
  select * into c from conversations where id = p_conv and (trader_id = uid or owner_id = uid);
  if c.id is null then raise exception 'forbidden'; end if;
  select * into l from listings where id = c.listing_id;
  select d2.* into d from deals d2 join trips t2 on t2.id = d2.trip_id
    left join cargo_items i2 on i2.deal_id = d2.id
    where d2.conversation_id = c.id
    order by (t2.status in ('open','sailing')) desc,
             (d2.status = 'confirmed' and coalesce(i2.status, 'delivered') <> 'delivered') desc, d2.created_at desc limit 1;
  if d.id is not null then
    select * into t from trips where id = d.trip_id;
    select * into it from cargo_items where deal_id = d.id;
  end if;
  -- a closed file stays visible until the vessel starts a new round
  if t.id is not null and t.status = 'delivered'
     and (d.status <> 'confirmed' or (l.active and coalesce(it.status, 'delivered') = 'delivered')) then
    d := null; t := null; it := null;
  end if;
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
    'delivery', case when d.status = 'confirmed' and t.status = 'delivered' then json_build_object('phone', t.delivery_phone, 'at', t.delivered_at) end,
    'cargo', case when d.status = 'confirmed' and it.id is not null then json_build_object(
                'code', it.code, 'pieces', it.pieces, 'delivered_pieces', it.delivered_pieces, 'status', it.status,
                'delivered_at', it.delivered_at, 'recipient', it.recipient) end);
end $$;

create or replace function public.deal_agree(p_conv uuid)
returns json language plpgsql security definer set search_path to 'public' as $$
declare uid uuid := auth.uid(); c conversations%rowtype; l listings%rowtype; tid uuid; d deals%rowtype; became boolean := false;
  p profiles%rowtype; it cargo_items%rowtype;
begin
  select * into c from conversations where id = p_conv and (trader_id = uid or owner_id = uid);
  if c.id is null then raise exception 'forbidden'; end if;
  select * into l from listings where id = c.listing_id;
  if not l.active then raise exception 'listing_inactive'; end if;
  if exists (select 1 from trips where listing_id = l.id and status = 'sailing') then raise exception 'trip_sailing'; end if;
  select id into tid from trips where listing_id = l.id and status = 'open';
  if tid is null then tid := _new_trip(l.id); end if;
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
    select * into it from cargo_items where deal_id = d.id;
    if it.id is null then
      select * into p from profiles where id = c.trader_id;
      it := _new_item(tid, coalesce(nullif(btrim(p.full_name), ''), p.company), p.phone, d.id, c.trader_id);
    end if;
    perform _sys_msg(c.id, uid, 'sys_confirmed', '🤝 درخواست ثبت شد (کد بار: ' || _bidi(it.code) || ')');
  end if;
  return json_build_object('confirmed', became, 'state', deal_state(p_conv));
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
  if exists (select 1 from cargo_items where deal_id = d.id and status <> 'reserved') then raise exception 'cargo_received'; end if;
  delete from cargo_items where deal_id = d.id;
  update deals set status = 'cancelled', updated_at = now() where id = d.id;
  perform _sys_msg(c.id, uid, 'sys_cancel', '✕ درخواست لغو شد');
  return deal_state(p_conv);
end $$;

-- owner: vessel is full and ready to sail; the trip is kept when it has confirmed requests or ledger entries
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
  if convs is null and not exists (select 1 from cargo_items where trip_id = t.id) then
    delete from trips where id = t.id;
    return json_build_object('trip_id', null, 'conversations', '[]'::json);
  end if;
  update trips set status = 'sailing', started_at = now(), photo_url = nullif(btrim(coalesce(p_photo, '')), ''),
    origin = l.position, destination = l.destination where id = t.id;
  perform _sys_msg(x, uid, 'sys_sail', '⚓ لنج تکمیل شد و آمادهٔ حرکت است') from unnest(coalesce(convs, '{}'::uuid[])) x;
  return json_build_object('trip_id', t.id, 'conversations', to_json(coalesce(convs, '{}'::uuid[])));
end $$;

-- owner: cargo is at the destination and ready for pickup (each file closes when that cargo is handed over)
create or replace function public.trip_deliver(p_phone text)
returns json language plpgsql security definer set search_path to 'public' as $$
declare uid uuid := auth.uid(); t trips%rowtype; convs uuid[]; ph text := btrim(coalesce(p_phone, ''));
begin
  if uid is null then raise exception 'not_authenticated'; end if;
  if char_length(ph) < 5 or char_length(ph) > 30 then raise exception 'bad_phone'; end if;
  select * into t from trips where owner_id = uid and status = 'sailing' order by started_at desc limit 1 for update;
  if t.id is null then raise exception 'no_trip'; end if;
  select array_agg(d.conversation_id) into convs from deals d left join cargo_items i on i.deal_id = d.id
    where d.trip_id = t.id and d.status = 'confirmed' and coalesce(i.status, '') <> 'delivered';
  update trips set status = 'delivered', delivered_at = now(), delivery_phone = ph where id = t.id;
  perform _sys_msg(x, uid, 'sys_deliver', '📦 بار شما آمادهٔ تحویل است. برای تحویل با این شماره تماس بگیرید: ' || _bidi(ph)) from unnest(coalesce(convs, '{}'::uuid[])) x;
  return json_build_object('trip_id', t.id, 'conversations', to_json(coalesce(convs, '{}'::uuid[])));
end $$;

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
    'id', t.id, 'seq', t.seq, 'status', t.status, 'started_at', t.started_at,
    'items', (select count(*) from cargo_items where trip_id = t.id),
    'pieces', (select coalesce(sum(pieces), 0) from cargo_items where trip_id = t.id),
    'traders', coalesce((select json_agg(json_build_object('conversation_id', d.conversation_id, 'name', p.full_name, 'company', p.company,
                  'code', i.code) order by d.confirmed_at)
                from deals d join profiles p on p.id = d.trader_id left join cargo_items i on i.deal_id = d.id
                where d.trip_id = t.id and d.status = 'confirmed'), '[]'::json)));
end $$;

create or replace function public.my_cargo()
returns json language plpgsql security definer set search_path to 'public' as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'not_authenticated'; end if;
  return (select coalesce(json_agg(x order by x.live desc, x.sort_at desc), '[]'::json) from (
    select d.id as deal_id, d.conversation_id, t.status as trip_status,
      (t.status <> 'delivered' or coalesce(i.status, 'delivered') <> 'delivered') as live,
      coalesce(i.delivered_at, t.delivered_at, t.started_at, d.confirmed_at) as sort_at,
      l.vessel_name, l.photo_url, l.position, l.destination, l.country, p.full_name as owner_name,
      d.confirmed_at, t.started_at, t.delivered_at, t.photo_url as trip_photo, t.delivery_phone,
      lc.support_name, lc.support_phone,
      i.code, i.pieces, i.delivered_pieces, i.status as item_status, i.received_at, i.delivered_at as item_delivered_at, i.recipient, i.photo_url as item_photo,
      case when t.status <> 'delivered' then l.lat end as lat,
      case when t.status <> 'delivered' then l.lon end as lon,
      case when t.status <> 'delivered' then l.loc_at end as loc_at
    from deals d
    join trips t on t.id = d.trip_id
    join listings l on l.id = t.listing_id
    join profiles p on p.id = d.owner_id
    left join listing_contacts lc on lc.listing_id = l.id
    left join cargo_items i on i.deal_id = d.id
    where d.trader_id = uid and d.status = 'confirmed'
      and (t.status in ('open','sailing')
           or coalesce(i.status, 'delivered') <> 'delivered'
           or coalesce(i.delivered_at, t.delivered_at) > now() - interval '30 days')) x);
end $$;

-- ---------- owner ledger ----------
create or replace function public.trips_list()
returns json language plpgsql security definer set search_path to 'public' as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'not_authenticated'; end if;
  return (select coalesce(json_agg(x order by x.seq desc), '[]'::json) from (
    select t.id, t.seq, t.status, t.origin, t.destination, t.created_at, t.started_at, t.delivered_at,
      count(i.id) as items, coalesce(sum(i.pieces), 0) as pieces,
      count(i.id) filter (where i.status = 'delivered') as delivered_items,
      count(i.id) filter (where i.status <> 'delivered') as waiting_items,
      count(i.id) filter (where not i.freight_paid and i.freight is not null) as unpaid
    from trips t left join cargo_items i on i.trip_id = t.id
    where t.owner_id = uid
    group by t.id) x);
end $$;

-- items of one trip (default: the current open/sailing trip, else the latest)
create or replace function public.cargo_list(p_trip uuid default null)
returns json language plpgsql security definer set search_path to 'public' as $$
declare uid uuid := auth.uid(); t trips%rowtype;
begin
  if uid is null then raise exception 'not_authenticated'; end if;
  if p_trip is not null then
    select * into t from trips where id = p_trip and owner_id = uid;
  else
    select * into t from trips where owner_id = uid
      order by (status in ('open','sailing')) desc, (status = 'sailing') desc, seq desc limit 1;
  end if;
  if t.id is null then return json_build_object('trip', null, 'items', '[]'::json); end if;
  return json_build_object(
    'trip', json_build_object('id', t.id, 'seq', t.seq, 'status', t.status, 'origin', t.origin, 'destination', t.destination,
               'created_at', t.created_at, 'started_at', t.started_at, 'delivered_at', t.delivered_at),
    'items', coalesce((select json_agg(_item_json(i) order by i.seq) from cargo_items i where i.trip_id = t.id), '[]'::json));
end $$;

-- internal: set the counted pieces (handover beside the vessel) and tell the trader
create or replace function public._cargo_count(p_item uuid, p_pieces int, p_actor uuid)
returns cargo_items language plpgsql security definer set search_path to 'public' as $$
declare it cargo_items%rowtype; conv uuid;
begin
  select * into it from cargo_items where id = p_item for update;
  if p_pieces is null or p_pieces < 1 or p_pieces > 100000 then raise exception 'bad_pieces'; end if;
  if it.status = 'delivered' then raise exception 'already_delivered'; end if;
  if p_pieces < it.delivered_pieces then raise exception 'bad_pieces'; end if;
  if it.pieces is not distinct from p_pieces and it.status = 'received' then return it; end if;
  update cargo_items set pieces = p_pieces, status = 'received', received_at = coalesce(received_at, now()), updated_at = now()
    where id = it.id returning * into it;
  select conversation_id into conv from deals where id = it.deal_id;
  if conv is not null then
    perform _sys_msg(conv, p_actor, 'sys_received', '📦 بار ' || _bidi(it.code) || ' تحویل لنج شد (' || _bidi(p_pieces::text) || ' بسته)');
  end if;
  return it;
end $$;
revoke all on function public._cargo_count(uuid, int, uuid) from public, anon, authenticated;

-- add a manual entry (customer without the app) or edit any entry
create or replace function public.cargo_save(p_id uuid, p_name text, p_phone text, p_pieces int,
  p_description text default null, p_freight text default null, p_paid boolean default false)
returns json language plpgsql security definer set search_path to 'public' as $$
declare uid uuid := auth.uid(); it cargo_items%rowtype; tid uuid; l listings%rowtype; conv uuid;
begin
  if uid is null then raise exception 'not_authenticated'; end if;
  if p_id is null then
    if char_length(btrim(coalesce(p_name, ''))) < 1 then raise exception 'bad_name'; end if;
    select id into tid from trips where owner_id = uid and status in ('open','sailing') order by (status = 'sailing') desc limit 1;
    if tid is null then
      select * into l from listings where owner_id = uid;
      if l.id is null then raise exception 'no_listing'; end if;
      tid := _new_trip(l.id);
    end if;
    it := _new_item(tid, p_name, p_phone, null, null);
  else
    select * into it from cargo_items where id = p_id and owner_id = uid;
    if it.id is null then raise exception 'not_found'; end if;
    if it.deal_id is null and char_length(btrim(coalesce(p_name, ''))) >= 1 then
      update cargo_items set name = btrim(p_name), phone = nullif(btrim(coalesce(p_phone, '')), '') where id = it.id;
    end if;
  end if;
  update cargo_items set description = nullif(btrim(coalesce(p_description, '')), ''),
    freight = nullif(btrim(coalesce(p_freight, '')), ''), freight_paid = coalesce(p_paid, false), updated_at = now()
    where id = it.id;
  if p_pieces is not null then it := _cargo_count(it.id, p_pieces, uid); end if;
  select * into it from cargo_items where id = it.id;
  select conversation_id into conv from deals where id = it.deal_id;
  return json_build_object('item', _item_json(it), 'conversation', conv);
end $$;

create or replace function public.cargo_receive(p_id uuid, p_pieces int)
returns json language plpgsql security definer set search_path to 'public' as $$
declare uid uuid := auth.uid(); it cargo_items%rowtype; conv uuid;
begin
  select * into it from cargo_items where id = p_id and owner_id = uid;
  if it.id is null then raise exception 'not_found'; end if;
  it := _cargo_count(it.id, p_pieces, uid);
  select conversation_id into conv from deals where id = it.deal_id;
  return json_build_object('item', _item_json(it), 'conversation', conv);
end $$;

-- hand cargo to its owner at the destination; partial deliveries add up
create or replace function public.cargo_deliver(p_id uuid, p_pieces int, p_recipient text default null, p_paid boolean default null, p_photo text default null)
returns json language plpgsql security definer set search_path to 'public' as $$
declare uid uuid := auth.uid(); it cargo_items%rowtype; conv uuid; done boolean;
begin
  select * into it from cargo_items where id = p_id and owner_id = uid for update;
  if it.id is null then raise exception 'not_found'; end if;
  if it.status = 'reserved' or it.pieces is null then raise exception 'not_received'; end if;
  if it.status = 'delivered' then raise exception 'already_delivered'; end if;
  if p_pieces is null or p_pieces < 1 or it.delivered_pieces + p_pieces > it.pieces then raise exception 'bad_pieces'; end if;
  done := it.delivered_pieces + p_pieces = it.pieces;
  update cargo_items set delivered_pieces = delivered_pieces + p_pieces,
    recipient = coalesce(nullif(btrim(coalesce(p_recipient, '')), ''), recipient),
    freight_paid = coalesce(p_paid, freight_paid),
    photo_url = coalesce(nullif(btrim(coalesce(p_photo, '')), ''), photo_url),
    status = case when done then 'delivered' else status end,
    delivered_at = case when done then now() else delivered_at end, updated_at = now()
    where id = it.id returning * into it;
  select conversation_id into conv from deals where id = it.deal_id;
  if conv is not null then
    perform _sys_msg(conv, uid, 'sys_handed',
      case when done then '✓ بار ' || _bidi(it.code) || ' کامل تحویل داده شد (' || _bidi(it.delivered_pieces || '/' || it.pieces) || ' بسته)'
           else '📦 بخشی از بار ' || _bidi(it.code) || ' تحویل داده شد (' || _bidi(it.delivered_pieces || '/' || it.pieces) || ' بسته)' end);
  end if;
  return json_build_object('item', _item_json(it), 'conversation', conv, 'done', done);
end $$;

-- manual entries only, and nothing handed over yet
create or replace function public.cargo_delete(p_id uuid)
returns void language plpgsql security definer set search_path to 'public' as $$
declare uid uuid := auth.uid(); it cargo_items%rowtype;
begin
  select * into it from cargo_items where id = p_id and owner_id = uid;
  if it.id is null then raise exception 'not_found'; end if;
  if it.deal_id is not null then raise exception 'from_app'; end if;
  if it.delivered_pieces > 0 then raise exception 'already_delivered'; end if;
  delete from cargo_items where id = it.id;
end $$;

-- search every trip by code, name or phone (client sends Latin digits)
create or replace function public.cargo_search(p_q text)
returns json language plpgsql security definer set search_path to 'public' as $$
declare uid uuid := auth.uid(); q text := btrim(coalesce(p_q, '')); digits text;
begin
  if uid is null then raise exception 'not_authenticated'; end if;
  if char_length(q) < 1 then return '[]'::json; end if;
  digits := regexp_replace(q, '\D', '', 'g');
  return (select coalesce(json_agg(_item_json(i) order by (i.code = q) desc, i.created_at desc), '[]'::json)
    from cargo_items i where i.id in (
      select c.id from cargo_items c
      where c.owner_id = uid and (
        c.code = q or c.code like q || '%'
        or c.name ilike '%' || q || '%'
        or (char_length(digits) >= 4 and regexp_replace(coalesce(c.phone, ''), '\D', '', 'g') like '%' || digits || '%'))
      order by (c.code = q) desc, c.created_at desc limit 50));
end $$;

grant execute on function public.deal_state(uuid), public.deal_agree(uuid), public.deal_cancel(uuid), public.trip_sail(text),
  public.trip_deliver(text), public.my_trip(), public.my_cargo(), public.chat_open(uuid),
  public.trips_list(), public.cargo_list(uuid), public.cargo_save(uuid, text, text, int, text, text, boolean),
  public.cargo_receive(uuid, int), public.cargo_deliver(uuid, int, text, boolean, text), public.cargo_delete(uuid),
  public.cargo_search(text) to authenticated;
-- Langargah 2.7: dashboards (owner, trader, admin), owner requests list, vessel views
-- Run after 007_cargo_ledger.sql
set search_path to public;

-- one row per trader, vessel and day: "how many traders saw my vessel today"
create table if not exists public.listing_views (
  listing_id uuid not null references public.listings(id) on delete cascade,
  viewer_id uuid not null references auth.users(id) on delete cascade,
  day date not null default current_date,
  created_at timestamptz not null default now(),
  primary key (listing_id, viewer_id, day)
);
create index if not exists listing_views_day on public.listing_views(day);
alter table public.listing_views enable row level security;
drop policy if exists "views admin" on public.listing_views;
create policy "views admin" on public.listing_views for select using ((select public.is_current_user_admin()));

create or replace function public.track_views(p_ids uuid[])
returns void language plpgsql security definer set search_path to 'public' as $$
declare uid uuid := auth.uid();
begin
  if uid is null or p_ids is null then return; end if;
  insert into listing_views (listing_id, viewer_id)
    select l.id, uid from listings l where l.id = any(p_ids[1:80]) and l.owner_id <> uid
    on conflict do nothing;
end $$;

-- owner home: everything on one screen, one round trip
create or replace function public.owner_overview()
returns json language plpgsql security definer set search_path to 'public' as $$
declare uid uuid := auth.uid(); l listings%rowtype; t trips%rowtype;
begin
  if uid is null then raise exception 'not_authenticated'; end if;
  select * into l from listings where owner_id = uid;
  select * into t from trips where owner_id = uid
    order by (status in ('open','sailing')) desc, (status = 'sailing') desc, seq desc limit 1;
  return json_build_object(
    'listing', case when l.id is null then null else json_build_object(
      'active', l.active, 'vessel', l.vessel_name, 'position', l.position, 'destination', l.destination, 'country', l.country,
      'photo', l.photo_url, 'lat', l.lat, 'lon', l.lon, 'loc_at', l.loc_at, 'share', l.share_location) end,
    'views_today', (select count(*) from listing_views v where v.listing_id = l.id and v.day = current_date),
    'views_yesterday', (select count(*) from listing_views v where v.listing_id = l.id and v.day = current_date - 1),
    'unread', (select count(*) from messages m join conversations c on c.id = m.conversation_id
               where c.owner_id = uid and m.sender_id <> uid and m.read_at is null),
    'unread_from', (select count(distinct m.conversation_id) from messages m join conversations c on c.id = m.conversation_id
               where c.owner_id = uid and m.sender_id <> uid and m.read_at is null),
    'requests', (select count(*) from deals d where d.trip_id = t.id and d.status = 'confirmed'),
    'waiting_me', (select count(*) from deals d join trips t2 on t2.id = d.trip_id
               where d.owner_id = uid and t2.status = 'open' and d.status = 'pending' and d.trader_ok_at is not null and d.owner_ok_at is null),
    'unpaid', (select count(*) from cargo_items i where i.owner_id = uid and i.freight is not null and not i.freight_paid),
    'unpaid_text', (select string_agg(i.freight, ' + ') from (select freight from cargo_items
               where owner_id = uid and freight is not null and not freight_paid order by created_at desc limit 3) i),
    'trip', case when t.id is null then null else json_build_object(
      'id', t.id, 'seq', t.seq, 'status', t.status, 'created_at', t.created_at, 'started_at', t.started_at,
      'items', (select count(*) from cargo_items where trip_id = t.id),
      'pieces', (select coalesce(sum(pieces), 0) from cargo_items where trip_id = t.id),
      'reserved', (select count(*) from cargo_items where trip_id = t.id and status = 'reserved'),
      'received', (select count(*) from cargo_items where trip_id = t.id and status = 'received'),
      'delivered', (select count(*) from cargo_items where trip_id = t.id and status = 'delivered'),
      'unpaid', (select count(*) from cargo_items where trip_id = t.id and freight is not null and not freight_paid)) end,
    'history', (select coalesce(json_agg(json_build_object('seq', x.seq, 'pieces', x.p) order by x.seq), '[]'::json) from (
               select t3.seq, (select coalesce(sum(pieces), 0) from cargo_items where trip_id = t3.id) p
               from trips t3 where t3.owner_id = uid order by t3.seq desc limit 6) x),
    'events', (select coalesce(json_agg(json_build_object('kind', e.kind, 'body', e.body, 'at', e.created_at, 'conv', e.conversation_id, 'who', e.who) order by e.created_at desc), '[]'::json) from (
               select m.kind, m.body, m.created_at, m.conversation_id, p.full_name as who
               from messages m join conversations c on c.id = m.conversation_id left join profiles p on p.id = c.trader_id
               where c.owner_id = uid and m.kind in ('sys_confirmed','sys_received','sys_handed','sys_cancel','sys_decline')
               order by m.id desc limit 8) e));
end $$;

-- owner «درخواست‌ها»: every conversation with its request state in the current round
create or replace function public.owner_requests()
returns json language plpgsql security definer set search_path to 'public' as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'not_authenticated'; end if;
  return (select coalesce(json_agg(x order by x.rank, x.last_at desc nulls last), '[]'::json) from (
    select c.id as conversation_id, p.full_name as name, p.company, p.country, c.last_message_at as last_at,
      coalesce(d.status, 'none') as status, d.trader_ok_at is not null as trader_ok, d.owner_ok_at is not null as owner_ok,
      ts.status as trip_status, ts.seq as trip_seq, i.code, i.pieces, i.delivered_pieces, i.status as item_status,
      (i.freight is not null and not coalesce(i.freight_paid, true)) as unpaid,
      (select m.body from messages m where m.conversation_id = c.id and m.kind = 'text' order by m.id desc limit 1) as last_body,
      (select count(*) from messages m where m.conversation_id = c.id and m.sender_id <> uid and m.read_at is null) as unread,
      case when d.status = 'pending' and d.trader_ok_at is not null and d.owner_ok_at is null then 0
           when d.status = 'pending' then 1 when d.status = 'confirmed' then 2 when d.status is null then 3 else 4 end as rank
    from conversations c
    join profiles p on p.id = c.trader_id
    left join lateral (select d2.* from deals d2 join trips t2 on t2.id = d2.trip_id where d2.conversation_id = c.id
                       order by (t2.status in ('open','sailing')) desc, d2.created_at desc limit 1) d on true
    left join trips ts on ts.id = d.trip_id
    left join cargo_items i on i.deal_id = d.id
    where c.owner_id = uid
    limit 200) x);
end $$;

-- trader home numbers
create or replace function public.trader_overview()
returns json language plpgsql security definer set search_path to 'public' as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'not_authenticated'; end if;
  return json_build_object(
    'unread', (select count(*) from messages m join conversations c on c.id = m.conversation_id
               where c.trader_id = uid and m.sender_id <> uid and m.read_at is null),
    'vessels', (select count(*) from listings where active),
    'vessels_today', (select count(*) from listings where active and updated_at::date = current_date),
    'archived', (select count(*) from deals d join trips t on t.id = d.trip_id left join cargo_items i on i.deal_id = d.id
                 where d.trader_id = uid and d.status = 'confirmed' and t.status = 'delivered'
                   and coalesce(i.status, 'delivered') = 'delivered'));
end $$;

-- trader archive: every closed file (no 30-day limit)
create or replace function public.my_cargo_archive()
returns json language plpgsql security definer set search_path to 'public' as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'not_authenticated'; end if;
  return (select coalesce(json_agg(x order by x.done_at desc nulls last), '[]'::json) from (
    select d.conversation_id, l.vessel_name, l.photo_url, t.origin, t.destination, p.full_name as owner_name,
      i.code, i.pieces, i.delivered_pieces, i.recipient, coalesce(i.delivered_at, t.delivered_at) as done_at
    from deals d join trips t on t.id = d.trip_id join listings l on l.id = t.listing_id
    join profiles p on p.id = d.owner_id left join cargo_items i on i.deal_id = d.id
    where d.trader_id = uid and d.status = 'confirmed' and t.status = 'delivered'
      and coalesce(i.status, 'delivered') = 'delivered'
    limit 300) x);
end $$;

-- admin: the whole picture
create or replace function public.admin_overview()
returns json language plpgsql security definer set search_path to 'public' as $$
begin
  if not is_admin() then raise exception 'forbidden'; end if;
  return json_build_object(
    'users', (select count(*) from profiles),
    'owners', (select count(*) from profiles where role = 'owner'),
    'traders', (select count(*) from profiles where role = 'trader'),
    'incomplete', (select count(*) from profiles where not onboarded),
    'signups_today', (select count(*) from auth.users where created_at::date = current_date),
    'signups_week', (select count(*) from auth.users where created_at > now() - interval '7 days'),
    'signups_prev_week', (select count(*) from auth.users where created_at between now() - interval '14 days' and now() - interval '7 days'),
    'active_today', (select count(*) from auth.users where last_sign_in_at::date = current_date),
    'listings_active', (select count(*) from listings where active),
    'listings_live', (select count(*) from listings where active and share_location and lat is not null and loc_at > now() - interval '30 minutes'),
    'listings_urgent', (select count(*) from listings where active and urgent),
    'deals', (select count(*) from deals where status = 'confirmed'),
    'deals_today', (select count(*) from deals where status = 'confirmed' and confirmed_at::date = current_date),
    'trips_active', (select count(*) from trips where status in ('open','sailing')
                     or (status = 'delivered' and exists (select 1 from cargo_items i where i.trip_id = trips.id and i.status <> 'delivered'))),
    'pieces_moving', (select coalesce(sum(pieces - delivered_pieces), 0) from cargo_items where status <> 'delivered' and pieces is not null),
    'messages_today', (select count(*) from messages where kind = 'text' and created_at::date = current_date),
    'messages_yesterday', (select count(*) from messages where kind = 'text' and created_at::date = current_date - 1),
    'views_today', (select count(*) from listing_views where day = current_date),
    'series', (select json_agg(json_build_object('day', g::date,
                 'signups', (select count(*) from auth.users u where u.created_at::date = g::date),
                 'deals', (select count(*) from deals d where d.status = 'confirmed' and d.confirmed_at::date = g::date),
                 'messages', (select count(*) from messages m where m.kind = 'text' and m.created_at::date = g::date)) order by g)
               from generate_series(current_date - 13, current_date, interval '1 day') g),
    'countries', (select coalesce(json_agg(json_build_object('name', country, 'n', n)), '[]'::json)
        from (select country, count(*) n from profiles where country is not null and country <> '' group by 1 order by 2 desc limit 5) c),
    'recent', (select coalesce(json_agg(r order by r.created_at desc), '[]'::json) from (
        select p.id, p.full_name, p.role, p.country, p.onboarded, u.created_at, u.email,
          (select active from listings where owner_id = p.id) as listing_active
        from profiles p join auth.users u on u.id = p.id order by u.created_at desc limit 6) r),
    'vessels', (select coalesce(json_agg(json_build_object('name', vessel_name, 'lat', lat, 'lon', lon, 'at', loc_at, 'urgent', urgent, 'position', position, 'destination', destination)), '[]'::json)
        from (select * from listings where active and lat is not null order by loc_at desc nulls last limit 200) v),
    'events', (select coalesce(json_agg(e order by e.at desc), '[]'::json) from (
        (select 'signup' as kind, coalesce(p.full_name, u.email) as who, p.role as extra, null::text as code, u.created_at as at
           from auth.users u left join profiles p on p.id = u.id order by u.created_at desc limit 6)
        union all
        (select 'deal', p.full_name, l.vessel_name, i.code, d.confirmed_at
           from deals d join profiles p on p.id = d.trader_id join trips t on t.id = d.trip_id join listings l on l.id = t.listing_id
           left join cargo_items i on i.deal_id = d.id where d.status = 'confirmed' order by d.confirmed_at desc limit 6)
        union all
        (select 'sail', l.vessel_name, t.destination, null, t.started_at
           from trips t join listings l on l.id = t.listing_id where t.started_at is not null order by t.started_at desc limit 4)
        union all
        (select 'handed', i.name, null, i.code, i.delivered_at
           from cargo_items i where i.status = 'delivered' order by i.delivered_at desc limit 4)
        order by at desc limit 12) e));
end $$;

grant execute on function public.track_views(uuid[]), public.owner_overview(), public.owner_requests(), public.trader_overview(),
  public.my_cargo_archive(), public.admin_overview() to authenticated;
