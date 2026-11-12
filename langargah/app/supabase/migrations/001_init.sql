-- Anchorage backend schema. Run in Supabase SQL editor.
create table profiles (
  id uuid primary key references auth.users on delete cascade,
  role text not null check (role in ('owner','trader')),
  created_at timestamptz default now()
);
create table listings (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid unique not null references auth.users on delete cascade,
  vessel_name text not null, vessel_type text default 'Cargo vessel',
  country text not null, position text not null, destination text not null,
  capacity text, cargo text, price text,
  active boolean not null default true,
  updated_at timestamptz default now()
);
create table listing_contacts (  -- phone numbers: never readable directly by traders
  listing_id uuid primary key references listings on delete cascade,
  contact_name text, messenger text, phone text not null
);
create table contact_views (
  trader_id uuid references auth.users on delete cascade,
  listing_id uuid references listings on delete cascade,
  month date not null,
  source text not null check (source in ('free','purchase','subscription')),
  primary key (trader_id, listing_id)
);
create table subscriptions (
  user_id uuid primary key references auth.users on delete cascade,
  status text, current_period_end timestamptz, stripe_customer_id text
);

alter table profiles enable row level security;
alter table listings enable row level security;
alter table listing_contacts enable row level security;
alter table contact_views enable row level security;
alter table subscriptions enable row level security;

-- Role is chosen once: insert allowed, NO update/delete policy => locked forever.
create policy "own profile read" on profiles for select using (auth.uid() = id);
create policy "choose role once" on profiles for insert with check (auth.uid() = id);

create policy "owner manages listing" on listings for all
  using (owner_id = auth.uid() and exists (select 1 from profiles where id = auth.uid() and role = 'owner'))
  with check (owner_id = auth.uid() and exists (select 1 from profiles where id = auth.uid() and role = 'owner'));
create policy "traders read active listings" on listings for select
  using (active and exists (select 1 from profiles where id = auth.uid() and role = 'trader'));

create policy "owner manages contact" on listing_contacts for all
  using (exists (select 1 from listings l where l.id = listing_id and l.owner_id = auth.uid()))
  with check (exists (select 1 from listings l where l.id = listing_id and l.owner_id = auth.uid()));

create policy "own views" on contact_views for select using (trader_id = auth.uid());
create policy "own subscription" on subscriptions for select using (user_id = auth.uid());

-- Reveal a phone number: enforces 3 free views/month, then subscription or prior purchase.
create or replace function reveal_contact(p_listing uuid) returns json
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); used int; c record; src text;
begin
  if uid is null or not exists (select 1 from profiles where id = uid and role = 'trader') then
    raise exception 'not_trader'; end if;
  if not exists (select 1 from listings where id = p_listing and active) then
    raise exception 'not_found'; end if;
  if not exists (select 1 from contact_views where trader_id = uid and listing_id = p_listing) then
    if exists (select 1 from subscriptions where user_id = uid and status in ('active','trialing') and current_period_end > now()) then
      src := 'subscription';
    else
      select count(*) into used from contact_views
        where trader_id = uid and source = 'free' and month = date_trunc('month', now())::date;
      if used >= 3 then raise exception 'quota_exceeded'; end if;
      src := 'free';
    end if;
    insert into contact_views (trader_id, listing_id, month, source)
      values (uid, p_listing, date_trunc('month', now())::date, src);
  end if;
  select contact_name, messenger, phone into c from listing_contacts where listing_id = p_listing;
  return json_build_object('contact_name', c.contact_name, 'messenger', c.messenger, 'phone', c.phone);
end $$;

-- Trader quota + already-revealed numbers.
create or replace function trader_status() returns json
language sql security definer set search_path = public as $$
  select json_build_object(
    'free_used', (select count(*) from contact_views where trader_id = auth.uid() and source = 'free'
                  and month = date_trunc('month', now())::date),
    'subscribed', exists (select 1 from subscriptions where user_id = auth.uid()
                  and status in ('active','trialing') and current_period_end > now()),
    'revealed', coalesce((select json_agg(json_build_object('listing_id', v.listing_id,
                  'contact_name', c.contact_name, 'messenger', c.messenger, 'phone', c.phone))
                  from contact_views v join listing_contacts c on c.listing_id = v.listing_id
                  where v.trader_id = auth.uid()), '[]'::json));
$$;
grant execute on function reveal_contact(uuid), trader_status() to authenticated;
