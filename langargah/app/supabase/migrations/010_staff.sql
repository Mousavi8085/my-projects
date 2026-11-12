-- 2.8.1 warehouse staff: the owner invites a staff member with a code; staff work the delivery desk and the manifest
-- for that owner's vessel, but never see the accounts (unless the owner lets them collect freight at the desk).

create table if not exists public.owner_staff (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  user_id uuid not null unique references auth.users(id) on delete cascade,
  name text not null,
  can_collect boolean not null default false,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  last_seen_at timestamptz
);
create index if not exists owner_staff_owner on public.owner_staff(owner_id);
alter table public.owner_staff enable row level security;
drop policy if exists "staff read" on public.owner_staff;
create policy "staff read" on public.owner_staff for select using (owner_id = (select auth.uid()) or user_id = (select auth.uid()));

create table if not exists public.staff_invites (
  code text primary key,
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  can_collect boolean not null default false,
  expires_at timestamptz not null default now() + interval '7 days',
  used_by uuid, used_at timestamptz,
  created_at timestamptz not null default now()
);
alter table public.staff_invites enable row level security;
drop policy if exists "invites read" on public.staff_invites;
create policy "invites read" on public.staff_invites for select using (owner_id = (select auth.uid()));

alter table public.cargo_deliveries add column if not exists by_name text;

-- whose desk this user works at: an active staff member works for their owner, everyone else for themselves
create or replace function public._desk_owner() returns uuid
language sql stable security definer set search_path to 'public' as $$
  select coalesce((select owner_id from owner_staff where user_id = auth.uid() and active), auth.uid())
$$;
create or replace function public._is_staff() returns boolean
language sql stable security definer set search_path to 'public' as $$
  select exists (select 1 from owner_staff where user_id = auth.uid() and active)
$$;
-- owners see money; staff only when the owner allowed collecting at the desk
create or replace function public._sees_money() returns boolean
language sql stable security definer set search_path to 'public' as $$
  select coalesce((select can_collect from owner_staff where user_id = auth.uid() and active), true)
$$;
create or replace function public._desk_item(it cargo_items) returns json
language sql stable security definer set search_path to 'public' as $$
  select case when _sees_money() then _item_json(it)
    else (_item_json(it)::jsonb - 'amount' - 'paid' - 'balance' - 'freight' - 'freight_paid' - 'customer' - 'conversation_id')::json end
$$;
revoke all on function public._desk_owner(), public._is_staff(), public._sees_money(), public._desk_item(cargo_items) from public, anon;

-- who is signed in to the panel
create or replace function public.panel_whoami()
returns json language plpgsql security definer set search_path to 'public' as $$
declare uid uuid := auth.uid(); s owner_staff%rowtype; p profiles%rowtype;
begin
  if uid is null then return null; end if;
  select * into s from owner_staff where user_id = uid;
  if s.id is not null then
    if not s.active then return json_build_object('role', 'disabled', 'name', s.name); end if;
    update owner_staff set last_seen_at = now() where id = s.id;
    return json_build_object('role', 'staff', 'name', s.name, 'can_collect', s.can_collect, 'owner_id', s.owner_id,
      'vessel', (select vessel_name from listings where owner_id = s.owner_id),
      'captain', (select full_name from profiles where id = s.owner_id));
  end if;
  select * into p from profiles where id = uid;
  return json_build_object('role', coalesce(p.role, 'none'), 'name', p.full_name, 'can_collect', true, 'owner_id', uid,
    'vessel', coalesce((select vessel_name from listings where owner_id = uid), p.vessel_name), 'captain', p.full_name);
end $$;

-- ---------- owner: manage staff ----------
create or replace function public._require_owner() returns uuid
language plpgsql stable security definer set search_path to 'public' as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'not_authenticated'; end if;
  if _is_staff() or not exists (select 1 from profiles where id = uid and role = 'owner') then raise exception 'owner_only'; end if;
  return uid;
end $$;
revoke all on function public._require_owner() from public, anon;

create or replace function public.staff_list()
returns json language plpgsql security definer set search_path to 'public' as $$
declare uid uuid := _require_owner();
begin
  return json_build_object(
    'staff', coalesce((select json_agg(json_build_object('id', s.id, 'name', s.name, 'email', u.email, 'can_collect', s.can_collect, 'active', s.active,
        'created_at', s.created_at, 'last_seen_at', s.last_seen_at,
        'today', (select count(*) from cargo_deliveries d where d.by_user = s.user_id and d.created_at::date = current_date),
        'total', (select count(*) from cargo_deliveries d where d.by_user = s.user_id)) order by s.created_at)
      from owner_staff s left join auth.users u on u.id = s.user_id where s.owner_id = uid), '[]'::json),
    'invites', coalesce((select json_agg(json_build_object('code', code, 'name', name, 'can_collect', can_collect, 'expires_at', expires_at) order by created_at desc)
      from staff_invites where owner_id = uid and used_by is null and expires_at > now()), '[]'::json));
end $$;

create or replace function public.staff_invite(p_name text, p_can_collect boolean default false)
returns json language plpgsql security definer set search_path to 'public' as $$
declare uid uuid := _require_owner(); c text; n text := btrim(coalesce(p_name, ''));
begin
  if char_length(n) < 1 then raise exception 'bad_name'; end if;
  if (select count(*) from owner_staff where owner_id = uid) >= 20 then raise exception 'too_many'; end if;
  loop
    c := lpad((floor(random() * 1000000))::int::text, 6, '0');
    exit when not exists (select 1 from staff_invites where code = c);
  end loop;
  insert into staff_invites (code, owner_id, name, can_collect) values (c, uid, n, coalesce(p_can_collect, false));
  return json_build_object('code', c, 'expires_at', now() + interval '7 days');
end $$;

create or replace function public.staff_invite_cancel(p_code text)
returns void language plpgsql security definer set search_path to 'public' as $$
declare uid uuid := _require_owner();
begin
  delete from staff_invites where code = p_code and owner_id = uid and used_by is null;
end $$;

create or replace function public.staff_update(p_id uuid, p_active boolean default null, p_can_collect boolean default null)
returns void language plpgsql security definer set search_path to 'public' as $$
declare uid uuid := _require_owner();
begin
  update owner_staff set active = coalesce(p_active, active), can_collect = coalesce(p_can_collect, can_collect)
    where id = p_id and owner_id = uid;
  if not found then raise exception 'not_found'; end if;
end $$;

create or replace function public.staff_remove(p_id uuid)
returns void language plpgsql security definer set search_path to 'public' as $$
declare uid uuid := _require_owner();
begin
  delete from owner_staff where id = p_id and owner_id = uid;
  if not found then raise exception 'not_found'; end if;
end $$;

-- ---------- staff: join with the code ----------
create or replace function public.staff_join(p_code text, p_name text default null)
returns json language plpgsql security definer set search_path to 'public' as $$
declare uid uuid := auth.uid(); inv staff_invites%rowtype; c text := regexp_replace(translate(coalesce(p_code, ''), '۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩', '01234567890123456789'), '\D', '', 'g');
begin
  if uid is null then raise exception 'not_authenticated'; end if;
  if exists (select 1 from profiles where id = uid and role = 'owner') or exists (select 1 from listings where owner_id = uid) then raise exception 'is_owner'; end if;
  select * into inv from staff_invites where code = c for update;
  if inv.code is null or inv.used_by is not null or inv.expires_at < now() then raise exception 'bad_code'; end if;
  if exists (select 1 from owner_staff where user_id = uid) then raise exception 'already_staff'; end if;
  insert into owner_staff (owner_id, user_id, name, can_collect)
    values (inv.owner_id, uid, coalesce(nullif(btrim(coalesce(p_name, '')), ''), inv.name), inv.can_collect);
  update staff_invites set used_by = uid, used_at = now() where code = inv.code;
  return panel_whoami();
end $$;

-- ---------- desk RPCs now work for staff (on their owner's data) ----------
create or replace function public.trips_list()
returns json language plpgsql security definer set search_path to 'public' as $$
declare uid uuid := _desk_owner(); money boolean := _sees_money();
begin
  if uid is null then raise exception 'not_authenticated'; end if;
  return (select coalesce(json_agg(x order by x.seq desc), '[]'::json) from (
    select t.id, t.seq, t.status, t.origin, t.destination, t.created_at, t.started_at, t.delivered_at,
      count(i.id) as items, coalesce(sum(i.pieces), 0) as pieces,
      count(i.id) filter (where i.status = 'delivered') as delivered_items,
      count(i.id) filter (where i.status <> 'delivered') as waiting_items,
      case when money then count(i.id) filter (where not i.freight_paid and (i.freight is not null or i.freight_amount is not null)) else 0 end as unpaid
    from trips t left join cargo_items i on i.trip_id = t.id
    where t.owner_id = uid
    group by t.id) x);
end $$;

create or replace function public.cargo_list(p_trip uuid default null)
returns json language plpgsql security definer set search_path to 'public' as $$
declare uid uuid := _desk_owner(); t trips%rowtype;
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
    'items', coalesce((select json_agg(_desk_item(i) order by i.seq) from cargo_items i where i.trip_id = t.id), '[]'::json));
end $$;

create or replace function public.cargo_search(p_q text)
returns json language plpgsql security definer set search_path to 'public' as $$
declare uid uuid := _desk_owner(); q text := btrim(coalesce(p_q, '')); digits text;
begin
  if uid is null then raise exception 'not_authenticated'; end if;
  if char_length(q) < 1 then return '[]'::json; end if;
  digits := regexp_replace(q, '\D', '', 'g');
  return (select coalesce(json_agg(_desk_item(i) order by (i.code = q) desc, i.created_at desc), '[]'::json)
    from cargo_items i where i.id in (
      select c.id from cargo_items c
      where c.owner_id = uid and (
        c.code = q or c.code like q || '%'
        or c.name ilike '%' || q || '%'
        or (char_length(digits) >= 4 and regexp_replace(coalesce(c.phone, ''), '\D', '', 'g') like '%' || digits || '%'))
      order by (c.code = q) desc, c.created_at desc limit 50));
end $$;

create or replace function public.cargo_receive(p_id uuid, p_pieces int)
returns json language plpgsql security definer set search_path to 'public' as $$
declare uid uuid := _desk_owner(); it cargo_items%rowtype; conv uuid;
begin
  select * into it from cargo_items where id = p_id and owner_id = uid;
  if it.id is null then raise exception 'not_found'; end if;
  it := _cargo_count(it.id, p_pieces, uid);
  select conversation_id into conv from deals where id = it.deal_id;
  return json_build_object('item', _desk_item(it), 'conversation', conv);
end $$;

create or replace function public.cargo_deliver(p_id uuid, p_pieces int, p_recipient text default null, p_paid boolean default null,
  p_photo text default null, p_signature text default null, p_pay_amount bigint default null, p_pay_method text default 'cash')
returns json language plpgsql security definer set search_path to 'public' as $$
declare uid uuid := _desk_owner(); me uuid := auth.uid(); staff boolean := _is_staff(); money boolean := _sees_money();
  it cargo_items%rowtype; conv uuid; done boolean; did uuid;
begin
  if uid is null then raise exception 'not_authenticated'; end if;
  select * into it from cargo_items where id = p_id and owner_id = uid for update;
  if it.id is null then raise exception 'not_found'; end if;
  if it.status = 'reserved' or it.pieces is null then raise exception 'not_received'; end if;
  if it.status = 'delivered' then raise exception 'already_delivered'; end if;
  if p_pieces is null or p_pieces < 1 or it.delivered_pieces + p_pieces > it.pieces then raise exception 'bad_pieces'; end if;
  if not money and ((p_pay_amount is not null and p_pay_amount > 0) or p_paid is not null) then raise exception 'no_permission'; end if;
  done := it.delivered_pieces + p_pieces = it.pieces;
  if p_pay_amount is not null and p_pay_amount > 0 then perform _pay(uid, it.id, p_pay_amount, p_pay_method, 'هنگام تحویل', current_date); end if;
  update cargo_items set delivered_pieces = delivered_pieces + p_pieces,
    recipient = coalesce(nullif(btrim(coalesce(p_recipient, '')), ''), recipient),
    freight_paid = case when freight_amount is not null then freight_paid else coalesce(p_paid, freight_paid) end,
    photo_url = coalesce(nullif(btrim(coalesce(p_photo, '')), ''), photo_url),
    status = case when done then 'delivered' else status end,
    delivered_at = case when done then now() else delivered_at end, updated_at = now()
    where id = it.id returning * into it;
  perform _sync_paid(it.id);
  insert into cargo_deliveries (item_id, owner_id, pieces, recipient, signature, photo_url, by_user, by_name)
    values (it.id, uid, p_pieces, nullif(btrim(coalesce(p_recipient, '')), ''), nullif(p_signature, ''), nullif(btrim(coalesce(p_photo, '')), ''), me,
            case when staff then (select name from owner_staff where user_id = me) else null end)
    returning id into did;
  select conversation_id into conv from deals where id = it.deal_id;
  if conv is not null then
    perform _sys_msg(conv, uid, 'sys_handed',
      case when done then '✓ بار ' || _bidi(it.code) || ' کامل تحویل داده شد (' || _bidi(it.delivered_pieces || '/' || it.pieces) || ' بسته)'
           else '📦 بخشی از بار ' || _bidi(it.code) || ' تحویل داده شد (' || _bidi(it.delivered_pieces || '/' || it.pieces) || ' بسته)' end);
  end if;
  select * into it from cargo_items where id = it.id;
  return json_build_object('item', _desk_item(it), 'conversation', conv, 'done', done, 'delivery', did, 'at', now());
end $$;

create or replace function public.item_detail(p_id uuid)
returns json language plpgsql security definer set search_path to 'public' as $$
declare uid uuid := _desk_owner(); money boolean := _sees_money(); it cargo_items%rowtype;
begin
  select * into it from cargo_items where id = p_id and owner_id = uid;
  if it.id is null then raise exception 'not_found'; end if;
  return json_build_object('item', _desk_item(it),
    'payments', case when money then coalesce((select json_agg(json_build_object('id', id, 'amount', amount, 'method', method, 'note', note, 'on', paid_on, 'at', created_at) order by created_at)
                 from cargo_payments where item_id = it.id), '[]'::json) else '[]'::json end,
    'deliveries', coalesce((select json_agg(json_build_object('id', id, 'pieces', pieces, 'recipient', recipient, 'at', created_at, 'signed', signature is not null, 'by', by_name) order by created_at)
                 from cargo_deliveries where item_id = it.id), '[]'::json),
    'vessel', (select vessel_name from listings where owner_id = uid), 'captain', (select full_name from profiles where id = uid));
end $$;

create or replace function public.desk_today()
returns json language plpgsql security definer set search_path to 'public' as $$
declare uid uuid := _desk_owner();
begin
  return json_build_object(
    'delivered', (select count(*) from cargo_deliveries where owner_id = uid and created_at::date = current_date),
    'waiting', (select count(*) from cargo_items i join trips t on t.id = i.trip_id where i.owner_id = uid and i.status = 'received' and t.status <> 'open'),
    'recent', coalesce((select json_agg(x order by x.at desc) from (
        select i.code, i.name, d.pieces, i.delivered_pieces, i.pieces as total, d.created_at as at, d.recipient, d.by_name as by
        from cargo_deliveries d join cargo_items i on i.id = d.item_id where d.owner_id = uid order by d.created_at desc limit 8) x), '[]'::json));
end $$;

-- staff may not touch the books: the owner-only RPCs already filter by auth.uid() = owner, so a staff member only
-- ever sees their own (empty) books there. Block them explicitly anyway, so the panel can't be misused.
create or replace function public._no_staff() returns void
language plpgsql stable security definer set search_path to 'public' as $$
begin
  if _is_staff() then raise exception 'owner_only'; end if;
end $$;
revoke all on function public._no_staff() from public, anon;

create or replace function public.cargo_set_amount(p_id uuid, p_amount bigint)
returns json language plpgsql security definer set search_path to 'public' as $$
declare uid uuid := auth.uid(); it cargo_items%rowtype;
begin
  perform _no_staff();
  if p_amount is not null and p_amount < 0 then raise exception 'bad_amount'; end if;
  update cargo_items set freight_amount = p_amount, freight = case when p_amount is null then freight else _toman(p_amount) || ' تومان' end, updated_at = now()
    where id = p_id and owner_id = uid returning * into it;
  if it.id is null then raise exception 'not_found'; end if;
  perform _sync_paid(it.id);
  select * into it from cargo_items where id = it.id;
  return json_build_object('item', _item_json(it));
end $$;

-- staff allowed to collect may take a payment at the desk (booked on the owner's books)
create or replace function public.payment_add(p_item uuid, p_amount bigint, p_method text default 'cash', p_note text default null, p_on date default null)
returns json language plpgsql security definer set search_path to 'public' as $$
declare uid uuid := _desk_owner(); pid uuid; it cargo_items%rowtype;
begin
  if uid is null then raise exception 'not_authenticated'; end if;
  if not _sees_money() then raise exception 'no_permission'; end if;
  pid := _pay(uid, p_item, p_amount, p_method, p_note, p_on);
  select * into it from cargo_items where id = p_item;
  return json_build_object('payment', pid, 'item', _desk_item(it), 'conversation', (select conversation_id from deals where id = it.deal_id));
end $$;

grant execute on function public.panel_whoami(), public.staff_list(), public.staff_invite(text, boolean), public.staff_invite_cancel(text),
  public.staff_update(uuid, boolean, boolean), public.staff_remove(uuid), public.staff_join(text, text) to authenticated;
