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
