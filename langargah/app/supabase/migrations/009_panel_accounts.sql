-- Langargah 2.8: warehouse panel + simple accounting (all amounts in toman)
--   freight as a number, payments (instalments), trip expenses, delivery records with signature,
--   customer statements (traders see their own), cash box.
-- Run after 008_dashboards.sql
set search_path to public;

alter table public.cargo_items add column if not exists freight_amount bigint check (freight_amount is null or freight_amount >= 0);
-- old free-text freight: keep the text, convert only plain numbers ("4800000", "۴٬۸۰۰٬۰۰۰ تومان")
update public.cargo_items
set freight_amount = nullif(regexp_replace(translate(freight, '۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩', '01234567890123456789'), '[^0-9]', '', 'g'), '')::bigint
where freight_amount is null and freight is not null
  and translate(freight, '۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩', '01234567890123456789') ~ '^\s*[0-9][0-9,٬. ]*\s*(تومان|toman)?\s*$';

create table if not exists public.cargo_payments (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  item_id uuid not null references public.cargo_items(id) on delete cascade,
  trader_id uuid references auth.users(id) on delete set null,
  amount bigint not null check (amount > 0),
  method text not null default 'cash' check (method in ('cash','card','transfer','other')),
  note text,
  paid_on date not null default current_date,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists cargo_payments_item on public.cargo_payments(item_id);
create index if not exists cargo_payments_owner on public.cargo_payments(owner_id, paid_on desc);
create index if not exists cargo_payments_trader on public.cargo_payments(trader_id);

create table if not exists public.trip_expenses (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  trip_id uuid references public.trips(id) on delete set null,
  category text not null default 'other',
  amount bigint not null check (amount > 0),
  method text not null default 'cash' check (method in ('cash','card','transfer','other')),
  note text,
  spent_on date not null default current_date,
  created_at timestamptz not null default now()
);
create index if not exists trip_expenses_owner on public.trip_expenses(owner_id, spent_on desc);

create table if not exists public.cargo_deliveries (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references public.cargo_items(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  pieces int not null check (pieces > 0),
  recipient text,
  signature text check (signature is null or char_length(signature) < 200000),
  photo_url text,
  by_user uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists cargo_deliveries_item on public.cargo_deliveries(item_id);
create index if not exists cargo_deliveries_owner on public.cargo_deliveries(owner_id, created_at desc);

alter table public.cargo_payments enable row level security;
alter table public.trip_expenses enable row level security;
alter table public.cargo_deliveries enable row level security;
drop policy if exists "payments read" on public.cargo_payments;
create policy "payments read" on public.cargo_payments for select using (owner_id = (select auth.uid()) or trader_id = (select auth.uid()));
drop policy if exists "expenses read" on public.trip_expenses;
create policy "expenses read" on public.trip_expenses for select using (owner_id = (select auth.uid()));
drop policy if exists "deliveries read" on public.cargo_deliveries;
create policy "deliveries read" on public.cargo_deliveries for select using (
  owner_id = (select auth.uid()) or exists (select 1 from cargo_items i where i.id = item_id and i.trader_id = (select auth.uid())));

-- ---------- helpers ----------
create or replace function public._paid(p_item uuid) returns bigint
language sql stable security definer set search_path to 'public' as $$
  select coalesce(sum(amount), 0)::bigint from cargo_payments where item_id = p_item $$;
create or replace function public._sync_paid(p_item uuid) returns void
language sql security definer set search_path to 'public' as $$
  update cargo_items set freight_paid = (freight_amount is not null and freight_amount > 0 and _paid(id) >= freight_amount)
    or (freight_amount is null and freight_paid) where id = p_item $$;
create or replace function public._toman(n bigint) returns text language sql immutable as $$ select to_char(n, 'FM999,999,999,999,990') $$;
/** One customer per app trader, otherwise per phone, otherwise per name. */
/** "4800000", "۴٬۸۰۰٬۰۰۰ تومان" -> 4800000; anything with another currency -> null */
create or replace function public._parse_toman(p text) returns bigint language sql immutable as $$
  select case when translate(p, '۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩', '01234567890123456789') ~ '^\s*[0-9][0-9,٬. ]*\s*(تومان|toman)?\s*$'
    then nullif(regexp_replace(translate(p, '۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩', '01234567890123456789'), '[^0-9]', '', 'g'), '')::bigint end $$;
create or replace function public._ckey(it cargo_items) returns text language sql immutable as $$
  select case when it.trader_id is not null then 'u:' || it.trader_id
              when char_length(regexp_replace(coalesce(it.phone, ''), '\D', '', 'g')) >= 7 then 'p:' || right(regexp_replace(it.phone, '\D', '', 'g'), 10)
              else 'n:' || lower(btrim(it.name)) end $$;
revoke all on function public._paid(uuid), public._sync_paid(uuid) from public, anon, authenticated;

create or replace function public._item_json(it cargo_items) returns json
language sql stable security definer set search_path to 'public' as $$
  select json_build_object('id', it.id, 'trip_id', it.trip_id, 'code', it.code, 'seq', it.seq, 'name', it.name, 'phone', it.phone,
    'description', it.description, 'pieces', it.pieces, 'delivered_pieces', it.delivered_pieces,
    'freight', it.freight, 'freight_paid', it.freight_paid, 'status', it.status, 'recipient', it.recipient, 'photo_url', it.photo_url,
    'received_at', it.received_at, 'delivered_at', it.delivered_at, 'created_at', it.created_at,
    'from_app', it.deal_id is not null,
    'conversation_id', (select conversation_id from deals where id = it.deal_id),
    'trip_seq', (select seq from trips where id = it.trip_id),
    'trip_status', (select status from trips where id = it.trip_id),
    'amount', it.freight_amount, 'paid', _paid(it.id),
    'balance', greatest(0, coalesce(it.freight_amount, 0) - _paid(it.id)),
    'customer', _ckey(it));
$$;

-- ---------- freight + payments ----------
drop function if exists public.cargo_save(uuid, text, text, int, text, text, boolean);
create or replace function public.cargo_save(p_id uuid, p_name text, p_phone text, p_pieces int,
  p_description text default null, p_freight text default null, p_paid boolean default false, p_amount bigint default null)
returns json language plpgsql security definer set search_path to 'public' as $$
declare uid uuid := auth.uid(); it cargo_items%rowtype; tid uuid; l listings%rowtype; conv uuid; due bigint;
begin
  if uid is null then raise exception 'not_authenticated'; end if;
  if p_amount is not null and p_amount < 0 then raise exception 'bad_amount'; end if;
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
    freight = case when p_amount is not null then _toman(p_amount) || ' تومان' else nullif(btrim(coalesce(p_freight, '')), '') end,
    freight_amount = coalesce(p_amount, _parse_toman(p_freight)),
    freight_paid = coalesce(p_paid, false), updated_at = now()
    where id = it.id returning * into it;
  -- "freight received" switch with a number: book the remainder as one cash payment
  if p_paid and it.freight_amount is not null then
    due := it.freight_amount - _paid(it.id);
    if due > 0 then
      insert into cargo_payments (owner_id, item_id, trader_id, amount, method, note, created_by) values (uid, it.id, it.trader_id, due, 'cash', 'دفتر بار', uid);
    end if;
  end if;
  perform _sync_paid(it.id);
  if p_pieces is not null then it := _cargo_count(it.id, p_pieces, uid); end if;
  select * into it from cargo_items where id = it.id;
  select conversation_id into conv from deals where id = it.deal_id;
  return json_build_object('item', _item_json(it), 'conversation', conv);
end $$;

create or replace function public.cargo_set_amount(p_id uuid, p_amount bigint)
returns json language plpgsql security definer set search_path to 'public' as $$
declare uid uuid := auth.uid(); it cargo_items%rowtype;
begin
  if p_amount is not null and p_amount < 0 then raise exception 'bad_amount'; end if;
  update cargo_items set freight_amount = p_amount, freight = case when p_amount is null then freight else _toman(p_amount) || ' تومان' end, updated_at = now()
    where id = p_id and owner_id = uid returning * into it;
  if it.id is null then raise exception 'not_found'; end if;
  perform _sync_paid(it.id);
  select * into it from cargo_items where id = it.id;
  return json_build_object('item', _item_json(it));
end $$;

create or replace function public._pay(p_owner uuid, p_item uuid, p_amount bigint, p_method text, p_note text, p_on date)
returns uuid language plpgsql security definer set search_path to 'public' as $$
declare it cargo_items%rowtype; pid uuid; conv uuid;
begin
  select * into it from cargo_items where id = p_item and owner_id = p_owner;
  if it.id is null then raise exception 'not_found'; end if;
  if p_amount is null or p_amount <= 0 then raise exception 'bad_amount'; end if;
  insert into cargo_payments (owner_id, item_id, trader_id, amount, method, note, paid_on, created_by)
    values (p_owner, it.id, it.trader_id, p_amount, coalesce(nullif(p_method, ''), 'cash'), nullif(btrim(coalesce(p_note, '')), ''), coalesce(p_on, current_date), auth.uid())
    returning id into pid;
  perform _sync_paid(it.id);
  select conversation_id into conv from deals where id = it.deal_id;
  if conv is not null then
    perform _sys_msg(conv, p_owner, 'sys_paid', '💳 پرداخت ثبت شد: ' || _bidi(_toman(p_amount)) || ' تومان (بار ' || _bidi(it.code) || ')');
  end if;
  return pid;
end $$;
revoke all on function public._pay(uuid, uuid, bigint, text, text, date) from public, anon, authenticated;

create or replace function public.payment_add(p_item uuid, p_amount bigint, p_method text default 'cash', p_note text default null, p_on date default null)
returns json language plpgsql security definer set search_path to 'public' as $$
declare uid uuid := auth.uid(); pid uuid; it cargo_items%rowtype;
begin
  if uid is null then raise exception 'not_authenticated'; end if;
  pid := _pay(uid, p_item, p_amount, p_method, p_note, p_on);
  select * into it from cargo_items where id = p_item;
  return json_build_object('payment', pid, 'item', _item_json(it), 'conversation', (select conversation_id from deals where id = it.deal_id));
end $$;

create or replace function public.payment_delete(p_id uuid)
returns void language plpgsql security definer set search_path to 'public' as $$
declare uid uuid := auth.uid(); item uuid;
begin
  delete from cargo_payments where id = p_id and owner_id = uid returning item_id into item;
  if item is null then raise exception 'not_found'; end if;
  perform _sync_paid(item);
end $$;

-- ---------- delivery with signature (+ optional payment at the desk) ----------
drop function if exists public.cargo_deliver(uuid, int, text, boolean, text);
create or replace function public.cargo_deliver(p_id uuid, p_pieces int, p_recipient text default null, p_paid boolean default null,
  p_photo text default null, p_signature text default null, p_pay_amount bigint default null, p_pay_method text default 'cash')
returns json language plpgsql security definer set search_path to 'public' as $$
declare uid uuid := auth.uid(); it cargo_items%rowtype; conv uuid; done boolean; did uuid;
begin
  select * into it from cargo_items where id = p_id and owner_id = uid for update;
  if it.id is null then raise exception 'not_found'; end if;
  if it.status = 'reserved' or it.pieces is null then raise exception 'not_received'; end if;
  if it.status = 'delivered' then raise exception 'already_delivered'; end if;
  if p_pieces is null or p_pieces < 1 or it.delivered_pieces + p_pieces > it.pieces then raise exception 'bad_pieces'; end if;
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
  insert into cargo_deliveries (item_id, owner_id, pieces, recipient, signature, photo_url, by_user)
    values (it.id, uid, p_pieces, nullif(btrim(coalesce(p_recipient, '')), ''), nullif(p_signature, ''), nullif(btrim(coalesce(p_photo, '')), ''), uid)
    returning id into did;
  select conversation_id into conv from deals where id = it.deal_id;
  if conv is not null then
    perform _sys_msg(conv, uid, 'sys_handed',
      case when done then '✓ بار ' || _bidi(it.code) || ' کامل تحویل داده شد (' || _bidi(it.delivered_pieces || '/' || it.pieces) || ' بسته)'
           else '📦 بخشی از بار ' || _bidi(it.code) || ' تحویل داده شد (' || _bidi(it.delivered_pieces || '/' || it.pieces) || ' بسته)' end);
  end if;
  select * into it from cargo_items where id = it.id;
  return json_build_object('item', _item_json(it), 'conversation', conv, 'done', done, 'delivery', did, 'at', now());
end $$;

-- one consignment with its payments and deliveries (desk)
create or replace function public.item_detail(p_id uuid)
returns json language plpgsql security definer set search_path to 'public' as $$
declare uid uuid := auth.uid(); it cargo_items%rowtype;
begin
  select * into it from cargo_items where id = p_id and owner_id = uid;
  if it.id is null then raise exception 'not_found'; end if;
  return json_build_object('item', _item_json(it),
    'payments', coalesce((select json_agg(json_build_object('id', id, 'amount', amount, 'method', method, 'note', note, 'on', paid_on, 'at', created_at) order by created_at)
                 from cargo_payments where item_id = it.id), '[]'::json),
    'deliveries', coalesce((select json_agg(json_build_object('id', id, 'pieces', pieces, 'recipient', recipient, 'at', created_at, 'signed', signature is not null) order by created_at)
                 from cargo_deliveries where item_id = it.id), '[]'::json),
    'vessel', (select vessel_name from listings where owner_id = uid), 'captain', (select full_name from profiles where id = uid));
end $$;

create or replace function public.desk_today()
returns json language plpgsql security definer set search_path to 'public' as $$
declare uid uuid := auth.uid();
begin
  return json_build_object(
    'delivered', (select count(*) from cargo_deliveries where owner_id = uid and created_at::date = current_date),
    'waiting', (select count(*) from cargo_items i join trips t on t.id = i.trip_id where i.owner_id = uid and i.status = 'received' and t.status <> 'open'),
    'recent', coalesce((select json_agg(x order by x.at desc) from (
        select i.code, i.name, d.pieces, i.delivered_pieces, i.pieces as total, d.created_at as at, d.recipient
        from cargo_deliveries d join cargo_items i on i.id = d.item_id where d.owner_id = uid order by d.created_at desc limit 8) x), '[]'::json));
end $$;

-- ---------- expenses ----------
create or replace function public.expense_add(p_trip uuid, p_category text, p_amount bigint, p_method text default 'cash', p_note text default null, p_on date default null)
returns uuid language plpgsql security definer set search_path to 'public' as $$
declare uid uuid := auth.uid(); eid uuid;
begin
  if uid is null then raise exception 'not_authenticated'; end if;
  if p_amount is null or p_amount <= 0 then raise exception 'bad_amount'; end if;
  if p_trip is not null and not exists (select 1 from trips where id = p_trip and owner_id = uid) then raise exception 'not_found'; end if;
  insert into trip_expenses (owner_id, trip_id, category, amount, method, note, spent_on)
    values (uid, p_trip, coalesce(nullif(btrim(coalesce(p_category, '')), ''), 'other'), p_amount, coalesce(nullif(p_method, ''), 'cash'), nullif(btrim(coalesce(p_note, '')), ''), coalesce(p_on, current_date))
    returning id into eid;
  return eid;
end $$;
create or replace function public.expense_delete(p_id uuid)
returns void language sql security definer set search_path to 'public' as $$ delete from trip_expenses where id = p_id and owner_id = auth.uid() $$;

-- ---------- reports ----------
create or replace function public.trip_accounts(p_trip uuid default null)
returns json language plpgsql security definer set search_path to 'public' as $$
declare uid uuid := auth.uid(); t trips%rowtype; inc bigint; exp bigint; paid bigint;
begin
  if uid is null then raise exception 'not_authenticated'; end if;
  if p_trip is not null then select * into t from trips where id = p_trip and owner_id = uid;
  else select * into t from trips where owner_id = uid order by (status in ('open','sailing')) desc, seq desc limit 1; end if;
  if t.id is null then return json_build_object('trip', null); end if;
  select coalesce(sum(freight_amount), 0) into inc from cargo_items where trip_id = t.id;
  select coalesce(sum(amount), 0) into exp from trip_expenses where trip_id = t.id;
  select coalesce(sum(p.amount), 0) into paid from cargo_payments p join cargo_items i on i.id = p.item_id where i.trip_id = t.id;
  return json_build_object(
    'trip', json_build_object('id', t.id, 'seq', t.seq, 'status', t.status, 'origin', t.origin, 'destination', t.destination, 'started_at', t.started_at, 'delivered_at', t.delivered_at),
    'trips', (select json_agg(json_build_object('id', id, 'seq', seq) order by seq desc) from trips where owner_id = uid),
    'income', inc, 'expenses', exp, 'paid', paid, 'profit', inc - exp,
    'receivable', (select coalesce(sum(greatest(0, coalesce(freight_amount, 0) - _paid(id))), 0) from cargo_items where trip_id = t.id),
    'debtors', (select count(*) from cargo_items where trip_id = t.id and coalesce(freight_amount, 0) > _paid(id)),
    'no_amount', (select count(*) from cargo_items where trip_id = t.id and freight_amount is null),
    'items', (select count(*) from cargo_items where trip_id = t.id),
    'by_category', coalesce((select json_agg(json_build_object('category', category, 'amount', s) order by s desc)
        from (select category, sum(amount) s from trip_expenses where trip_id = t.id group by 1) c), '[]'::json),
    'expense_list', coalesce((select json_agg(json_build_object('id', id, 'category', category, 'amount', amount, 'method', method, 'note', note, 'on', spent_on) order by spent_on desc, created_at desc)
        from trip_expenses where trip_id = t.id), '[]'::json),
    'payment_list', coalesce((select json_agg(json_build_object('id', p.id, 'amount', p.amount, 'method', p.method, 'note', p.note, 'on', p.paid_on, 'code', i.code, 'name', i.name) order by p.paid_on desc, p.created_at desc)
        from cargo_payments p join cargo_items i on i.id = p.item_id where i.trip_id = t.id), '[]'::json));
end $$;

create or replace function public.customers_list()
returns json language plpgsql security definer set search_path to 'public' as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'not_authenticated'; end if;
  return (select coalesce(json_agg(x order by x.balance desc, x.last_at desc), '[]'::json) from (
    select _ckey(i) as key, (array_agg(i.name order by i.created_at desc))[1] as name, (array_agg(i.phone order by i.created_at desc) filter (where i.phone is not null))[1] as phone,
      bool_or(i.deal_id is not null) as from_app, count(*) as items, count(distinct i.trip_id) as trips,
      coalesce(sum(i.freight_amount), 0) as total, coalesce(sum(_paid(i.id)), 0) as paid,
      coalesce(sum(greatest(0, coalesce(i.freight_amount, 0) - _paid(i.id))), 0) as balance, max(i.created_at) as last_at
    from cargo_items i where i.owner_id = uid group by _ckey(i)) x);
end $$;

create or replace function public.customer_statement(p_key text)
returns json language plpgsql security definer set search_path to 'public' as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'not_authenticated'; end if;
  return json_build_object(
    'items', coalesce((select json_agg(_item_json(i) order by i.created_at) from cargo_items i where i.owner_id = uid and _ckey(i) = p_key), '[]'::json),
    'rows', coalesce((select json_agg(r order by r.at, r.kind desc) from (
        select 'charge' as kind, coalesce(i.received_at, i.created_at) as at, i.code, i.freight_amount as amount, i.pieces, i.description as note, null::text as method
        from cargo_items i where i.owner_id = uid and _ckey(i) = p_key and i.freight_amount is not null
        union all
        select 'payment', p.paid_on::timestamptz + (p.created_at - p.created_at::date), i.code, p.amount, null, p.note, p.method
        from cargo_payments p join cargo_items i on i.id = p.item_id where i.owner_id = uid and _ckey(i) = p_key) r), '[]'::json));
end $$;

create or replace function public.cash_summary()
returns json language plpgsql security definer set search_path to 'public' as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'not_authenticated'; end if;
  return json_build_object(
    'in_cash', (select coalesce(sum(amount), 0) from cargo_payments where owner_id = uid and method = 'cash'),
    'in_bank', (select coalesce(sum(amount), 0) from cargo_payments where owner_id = uid and method <> 'cash'),
    'out_cash', (select coalesce(sum(amount), 0) from trip_expenses where owner_id = uid and method = 'cash'),
    'out_bank', (select coalesce(sum(amount), 0) from trip_expenses where owner_id = uid and method <> 'cash'),
    'month_in', (select coalesce(sum(amount), 0) from cargo_payments where owner_id = uid and paid_on >= date_trunc('month', current_date)),
    'month_out', (select coalesce(sum(amount), 0) from trip_expenses where owner_id = uid and spent_on >= date_trunc('month', current_date)),
    'moves', coalesce((select json_agg(m order by m.on desc, m.at desc) from (
        (select 'in' as dir, p.paid_on as on, p.created_at as at, p.amount, p.method, i.code, i.name as who, p.note from cargo_payments p join cargo_items i on i.id = p.item_id where p.owner_id = uid order by p.paid_on desc, p.created_at desc limit 60)
        union all
        (select 'out', e.spent_on, e.created_at, e.amount, e.method, (select seq::text from trips where id = e.trip_id), e.category, e.note from trip_expenses e where e.owner_id = uid order by e.spent_on desc, e.created_at desc limit 60)
      ) m), '[]'::json));
end $$;

-- ---------- trader: «حساب من» ----------
create or replace function public.my_accounts()
returns json language plpgsql security definer set search_path to 'public' as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'not_authenticated'; end if;
  return (select coalesce(json_agg(x order by x.balance desc, x.last_at desc), '[]'::json) from (
    select i.owner_id, (select vessel_name from listings where owner_id = i.owner_id) as vessel, (select full_name from profiles where id = i.owner_id) as captain,
      coalesce(sum(i.freight_amount), 0) as total, coalesce(sum(_paid(i.id)), 0) as paid,
      coalesce(sum(greatest(0, coalesce(i.freight_amount, 0) - _paid(i.id))), 0) as balance, max(i.created_at) as last_at,
      (select json_agg(r order by r.at desc) from (
         select 'charge' as kind, coalesce(i2.received_at, i2.created_at) as at, i2.code, i2.freight_amount as amount, i2.pieces, null::text as method
         from cargo_items i2 where i2.trader_id = uid and i2.owner_id = i.owner_id and i2.freight_amount is not null
         union all
         select 'payment', p.paid_on::timestamptz + (p.created_at - p.created_at::date), i3.code, p.amount, null, p.method
         from cargo_payments p join cargo_items i3 on i3.id = p.item_id where p.trader_id = uid and i3.owner_id = i.owner_id) r) as rows
    from cargo_items i where i.trader_id = uid group by i.owner_id) x);
end $$;

grant execute on function public.cargo_save(uuid, text, text, int, text, text, boolean, bigint), public.cargo_set_amount(uuid, bigint),
  public.payment_add(uuid, bigint, text, text, date), public.payment_delete(uuid),
  public.cargo_deliver(uuid, int, text, boolean, text, text, bigint, text), public.item_detail(uuid), public.desk_today(),
  public.expense_add(uuid, text, bigint, text, text, date), public.expense_delete(uuid), public.trip_accounts(uuid),
  public.customers_list(), public.customer_statement(text), public.cash_summary(), public.my_accounts() to authenticated;
