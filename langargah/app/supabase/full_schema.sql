-- Langargah: full schema (snapshot 2026-10-24). Apply to an empty Supabase project.
set search_path = public, extensions;

-- ---------- tables ----------
create table public.admins (user_id uuid not null);
create table public.app_secrets (key text not null, value text not null);
create table public.app_settings (key text not null, value jsonb not null);
create table public.contact_views (
  trader_id uuid not null, listing_id uuid not null, month date not null, source text not null,
  created_at timestamptz default now() not null);
create table public.conversations (
  id uuid default gen_random_uuid() not null, listing_id uuid not null, trader_id uuid not null, owner_id uuid not null,
  created_at timestamptz default now() not null, last_message_at timestamptz);
create table public.listing_contacts (listing_id uuid not null, contact_name text, messenger text, phone text not null);
create table public.listings (
  id uuid default gen_random_uuid() not null, owner_id uuid not null, vessel_name text not null,
  vessel_type text default 'Cargo vessel'::text, country text not null, "position" text not null, destination text not null,
  capacity text, cargo text, price text, active boolean default true not null, updated_at timestamptz default now(),
  photo_url text, small_cargo boolean default false not null, last_lat double precision, last_lng double precision,
  last_location_at timestamptz, urgent boolean default false not null, share_location boolean default false not null,
  lat double precision, lon double precision, loc_at timestamptz);
create table public.messages (
  id bigint generated always as identity not null, conversation_id uuid not null, sender_id uuid not null,
  body text not null, created_at timestamptz default now() not null, read_at timestamptz, recipient_id uuid);
create table public.profiles (
  id uuid not null, role text not null, created_at timestamptz default now(), is_admin boolean default false not null,
  full_name text, phone text, country text, company text, work_field text, vessel_name text, vessel_type text,
  vessel_reg text, onboarded boolean default false not null, terms_accepted_at timestamptz);
create table public.push_subscriptions (
  id uuid default gen_random_uuid() not null, user_id uuid not null, endpoint text not null, p256dh text not null,
  auth text not null, created_at timestamptz default now() not null);
create table public.subscriptions (user_id uuid not null, status text, current_period_end timestamptz, stripe_customer_id text);

-- ---------- keys ----------
alter table public.profiles add constraint profiles_pkey primary key (id);
alter table public.listings add constraint listings_pkey primary key (id);
alter table public.listings add constraint listings_owner_id_key unique (owner_id);
alter table public.listing_contacts add constraint listing_contacts_pkey primary key (listing_id);
alter table public.contact_views add constraint contact_views_pkey primary key (trader_id, listing_id);
alter table public.subscriptions add constraint subscriptions_pkey primary key (user_id);
alter table public.app_settings add constraint app_settings_pkey primary key (key);
alter table public.app_secrets add constraint app_secrets_pkey primary key (key);
alter table public.admins add constraint admins_pkey primary key (user_id);
alter table public.conversations add constraint conversations_pkey primary key (id);
alter table public.conversations add constraint conversations_listing_id_trader_id_key unique (listing_id, trader_id);
alter table public.messages add constraint messages_pkey primary key (id);
alter table public.push_subscriptions add constraint push_subscriptions_pkey primary key (id);
alter table public.push_subscriptions add constraint push_subscriptions_endpoint_key unique (endpoint);

alter table public.profiles add constraint profiles_id_fkey foreign key (id) references auth.users(id) on delete cascade;
alter table public.profiles add constraint profiles_role_check check (role = any (array['owner'::text, 'trader'::text]));
alter table public.listings add constraint listings_owner_id_fkey foreign key (owner_id) references auth.users(id) on delete cascade;
alter table public.listing_contacts add constraint listing_contacts_listing_id_fkey foreign key (listing_id) references public.listings(id) on delete cascade;
alter table public.contact_views add constraint contact_views_listing_id_fkey foreign key (listing_id) references public.listings(id) on delete cascade;
alter table public.contact_views add constraint contact_views_trader_id_fkey foreign key (trader_id) references auth.users(id) on delete cascade;
alter table public.contact_views add constraint contact_views_source_check check (source = any (array['free'::text, 'purchase'::text, 'subscription'::text]));
alter table public.subscriptions add constraint subscriptions_user_id_fkey foreign key (user_id) references auth.users(id) on delete cascade;
alter table public.admins add constraint admins_user_id_fkey foreign key (user_id) references auth.users(id) on delete cascade;
alter table public.conversations add constraint conversations_listing_id_fkey foreign key (listing_id) references public.listings(id) on delete cascade;
alter table public.conversations add constraint conversations_trader_id_fkey foreign key (trader_id) references auth.users(id) on delete cascade;
alter table public.conversations add constraint conversations_owner_id_fkey foreign key (owner_id) references auth.users(id) on delete cascade;
alter table public.messages add constraint messages_recipient_id_fkey foreign key (recipient_id) references auth.users(id) on delete cascade;
alter table public.messages add constraint messages_conversation_id_fkey foreign key (conversation_id) references public.conversations(id) on delete cascade;
alter table public.messages add constraint messages_sender_id_fkey foreign key (sender_id) references auth.users(id) on delete cascade;
alter table public.messages add constraint messages_body_check check (char_length(body) >= 1 and char_length(body) <= 2000);
alter table public.push_subscriptions add constraint push_subscriptions_user_id_fkey foreign key (user_id) references auth.users(id) on delete cascade;

-- ---------- indexes ----------
create index messages_conv_idx on public.messages (conversation_id, id);
create index messages_sender_idx on public.messages (sender_id);
create index messages_unread_idx on public.messages (conversation_id) where read_at is null;
create index messages_recipient_idx on public.messages (recipient_id, id);
create index listings_active_country_idx on public.listings (country, updated_at desc) where active;
create index profiles_role_idx on public.profiles (role) where onboarded;
create index contact_views_listing_idx on public.contact_views (listing_id);
create index conversations_trader_idx on public.conversations (trader_id);
create index conversations_owner_idx on public.conversations (owner_id);
create index conversations_last_idx on public.conversations (last_message_at desc);
create index push_subscriptions_user_idx on public.push_subscriptions (user_id);

-- ---------- functions ----------
create or replace function public.is_admin() returns boolean language sql stable security definer set search_path to 'public' as $$
  select exists (select 1 from admins where user_id = auth.uid())
      or coalesce((select is_admin from profiles where id = auth.uid()), false)
$$;
create or replace function public.is_current_user_admin() returns boolean language sql security definer set search_path to 'public' as $$
  select coalesce((select is_admin from public.profiles where id = auth.uid()), false);
$$;
create or replace function public.my_role() returns text language sql stable security definer set search_path to 'public' as $$
  select role from public.profiles where id = auth.uid()
$$;
create or replace function public.lock_profile_role() returns trigger language plpgsql set search_path to 'public' as $$
begin
  if new.role is distinct from old.role then raise exception 'role_locked'; end if;
  return new;
end $$;

create or replace function public.admin_delete_listing(p_listing uuid) returns void language plpgsql security definer set search_path to 'public' as $$
begin
  if not is_admin() then raise exception 'forbidden'; end if;
  delete from listings where id = p_listing;
end $$;
create or replace function public.admin_delete_user(p_user uuid) returns void language plpgsql security definer set search_path to 'public' as $$
begin
  if not is_admin() then raise exception 'forbidden'; end if;
  if p_user = auth.uid() then raise exception 'cannot_delete_self'; end if;
  delete from auth.users where id = p_user;
end $$;
create or replace function public.admin_listings() returns json language plpgsql security definer set search_path to 'public' as $$
begin
  if not is_admin() then raise exception 'forbidden'; end if;
  return (select coalesce(json_agg(x order by x.updated_at desc), '[]'::json) from (
    select l.id, l.vessel_name, l.country, l.position, l.destination, l.urgent, l.active,
           l.share_location, l.lat, l.lon, l.loc_at, l.updated_at, p.full_name as owner_name, u.email as owner_email,
           (select count(*) from contact_views v where v.listing_id = l.id) as views
    from listings l join auth.users u on u.id = l.owner_id left join profiles p on p.id = l.owner_id) x);
end $$;
create or replace function public.admin_set_listing_active(p_listing uuid, p_active boolean) returns void language plpgsql security definer set search_path to 'public' as $$
begin
  if not is_admin() then raise exception 'forbidden'; end if;
  update listings set active = p_active where id = p_listing;
end $$;
create or replace function public.admin_stats() returns json language plpgsql security definer set search_path to 'public' as $$
begin
  if not is_admin() then raise exception 'forbidden'; end if;
  return json_build_object(
    'users', (select count(*) from profiles),
    'owners', (select count(*) from profiles where role = 'owner'),
    'traders', (select count(*) from profiles where role = 'trader'),
    'onboarded', (select count(*) from profiles where onboarded),
    'listings_total', (select count(*) from listings),
    'listings_active', (select count(*) from listings where active),
    'listings_urgent', (select count(*) from listings where active and urgent),
    'listings_sharing', (select count(*) from listings where active and share_location and lat is not null),
    'views_total', (select count(*) from contact_views),
    'views_today', (select count(*) from contact_views where created_at::date = current_date),
    'views_7d', (select count(*) from contact_views where created_at > now() - interval '7 days'),
    'signups_14d', (select coalesce(json_agg(json_build_object('day', d::date, 'n', n) order by d), '[]'::json)
        from (select g d, (select count(*) from auth.users u where u.created_at::date = g::date) n
              from generate_series(current_date - 13, current_date, interval '1 day') g) s),
    'views_14d', (select coalesce(json_agg(json_build_object('day', d::date, 'n', n) order by d), '[]'::json)
        from (select g d, (select count(*) from contact_views v where v.created_at::date = g::date) n
              from generate_series(current_date - 13, current_date, interval '1 day') g) s),
    'countries', (select coalesce(json_agg(json_build_object('name', country, 'n', n)), '[]'::json)
        from (select country, count(*) n from profiles where country is not null group by 1 order by 2 desc limit 8) c),
    'fields', (select coalesce(json_agg(json_build_object('name', work_field, 'n', n)), '[]'::json)
        from (select work_field, count(*) n from profiles where work_field is not null group by 1 order by 2 desc limit 8) f)
  );
end $$;
create or replace function public.admin_users() returns json language plpgsql security definer set search_path to 'public' as $$
begin
  if not is_admin() then raise exception 'forbidden'; end if;
  return (select coalesce(json_agg(x order by x.created_at desc), '[]'::json) from (
    select p.id, u.email, p.role, p.full_name, p.phone, p.country, p.company, p.work_field,
           p.vessel_name, p.vessel_type, p.vessel_reg, p.onboarded, u.created_at, u.last_sign_in_at,
           (coalesce(p.is_admin, false) or exists (select 1 from admins a where a.user_id = p.id)) as is_admin
    from profiles p join auth.users u on u.id = p.id) x);
end $$;
create or replace function public.deactivate_my_listing() returns void language sql security definer set search_path to 'public' as $$
  update listings set active = false where owner_id = auth.uid();
$$;
create or replace function public.list_traders() returns json language plpgsql security definer set search_path to 'public' as $$
declare uid uuid := auth.uid();
begin
  if uid is null or not exists (select 1 from listings where owner_id = uid and active) then return '[]'::json; end if;
  return (select coalesce(json_agg(json_build_object('id', p.id, 'name', p.full_name, 'company', p.company,
            'work_field', p.work_field, 'country', p.country) order by p.created_at desc), '[]'::json)
          from profiles p where p.role = 'trader' and p.onboarded);
end $$;
create or replace function public.mark_read(p_conv uuid) returns void language sql security definer set search_path to 'public' as $$
  update messages set read_at = now()
  where conversation_id = p_conv and sender_id <> auth.uid() and read_at is null
    and exists (select 1 from conversations c where c.id = p_conv and (c.trader_id = auth.uid() or c.owner_id = auth.uid()));
$$;
create or replace function public.my_conversations() returns json language plpgsql security definer set search_path to 'public' as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'not_authenticated'; end if;
  return (select coalesce(json_agg(x order by x.last_at desc nulls last), '[]'::json) from (
    select c.id, c.listing_id, l.vessel_name, l.active as listing_active, l.position as listing_position, l.country as listing_country, c.last_message_at as last_at,
      (select m.body from messages m where m.conversation_id = c.id order by m.id desc limit 1) as last_body,
      (select count(*) from messages m where m.conversation_id = c.id and m.sender_id <> uid and m.read_at is null) as unread,
      case when c.owner_id = uid then 'owner' else 'trader' end as me,
      json_build_object('name', p.full_name, 'company', p.company, 'work_field', p.work_field, 'country', p.country,
        'vessel_name', p.vessel_name, 'role', p.role) as other
    from conversations c
    join listings l on l.id = c.listing_id
    join profiles p on p.id = case when c.owner_id = uid then c.trader_id else c.owner_id end
    where (c.owner_id = uid and exists (select 1 from messages m where m.conversation_id = c.id))
       or c.trader_id = uid) x);
end $$;
create or replace function public.owner_start_conversation(p_trader uuid) returns uuid language plpgsql security definer set search_path to 'public' as $$
declare uid uuid := auth.uid(); l record; cid uuid;
begin
  select id into l from listings where owner_id = uid and active;
  if uid is null or l.id is null then raise exception 'listing_inactive'; end if;
  if not exists (select 1 from profiles where id = p_trader and role = 'trader') then raise exception 'not_found'; end if;
  insert into conversations (listing_id, trader_id, owner_id) values (l.id, p_trader, uid)
  on conflict (listing_id, trader_id) do nothing;
  select id into cid from conversations where listing_id = l.id and trader_id = p_trader;
  return cid;
end $$;
create or replace function public.reveal_contact(p_listing uuid) returns json language plpgsql security definer set search_path to 'public' as $$
declare
  uid uuid := auth.uid();
  free_limit int := (select case when jsonb_typeof(value) = 'number' then (value #>> '{}')::int end
                     from app_settings where key = 'contact_view_limit');
  used int; c record; src text;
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
      if free_limit is not null and used >= free_limit then raise exception 'quota_exceeded'; end if;
      src := 'free';
    end if;
    insert into contact_views (trader_id, listing_id, month, source)
      values (uid, p_listing, date_trunc('month', now())::date, src);
  end if;
  select contact_name, messenger, phone into c from listing_contacts where listing_id = p_listing;
  return json_build_object('contact_name', c.contact_name, 'messenger', c.messenger, 'phone', c.phone);
end $$;
create or replace function public.save_push(p_endpoint text, p_p256dh text, p_auth text) returns void language plpgsql security definer set search_path to 'public' as $$
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  insert into push_subscriptions (user_id, endpoint, p256dh, auth) values (auth.uid(), p_endpoint, p_p256dh, p_auth)
  on conflict (endpoint) do update set user_id = auth.uid(), p256dh = excluded.p256dh, auth = excluded.auth;
end $$;
create or replace function public.send_message(p_conv uuid, p_body text) returns bigint language plpgsql security definer set search_path to 'public' as $$
declare uid uuid := auth.uid(); c record; mid bigint; body text := btrim(coalesce(p_body, ''));
begin
  if uid is null then raise exception 'not_authenticated'; end if;
  select * into c from conversations where id = p_conv and (trader_id = uid or owner_id = uid);
  if c.id is null then raise exception 'forbidden'; end if;
  if not exists (select 1 from listings where id = c.listing_id and active) then raise exception 'listing_inactive'; end if;
  if char_length(body) < 1 or char_length(body) > 2000 then raise exception 'bad_message'; end if;
  if (select count(*) from messages where sender_id = uid and created_at > now() - interval '1 minute') >= 30 then
    raise exception 'rate_limited'; end if;
  insert into messages (conversation_id, sender_id, recipient_id, body)
    values (c.id, uid, case when uid = c.trader_id then c.owner_id else c.trader_id end, body) returning id into mid;
  update conversations set last_message_at = now() where id = c.id;
  return mid;
end $$;
create or replace function public.start_conversation(p_listing uuid) returns uuid language plpgsql security definer set search_path to 'public' as $$
declare uid uuid := auth.uid(); l record; cid uuid;
begin
  if uid is null or not exists (select 1 from profiles where id = uid and role = 'trader') then raise exception 'not_trader'; end if;
  select id, owner_id into l from listings where id = p_listing and active;
  if l.id is null then raise exception 'not_found'; end if;
  insert into conversations (listing_id, trader_id, owner_id) values (l.id, uid, l.owner_id)
  on conflict (listing_id, trader_id) do nothing;
  select id into cid from conversations where listing_id = l.id and trader_id = uid;
  return cid;
end $$;
create or replace function public.trader_status() returns json language sql security definer set search_path to 'public' as $$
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

-- only signed-in users may call the API functions
do $$ declare f record; begin
  for f in select p.oid::regprocedure as sig from pg_proc p where pronamespace = 'public'::regnamespace and prokind = 'f'
           and p.proname <> 'lock_profile_role' loop
    execute format('revoke execute on function %s from public, anon', f.sig);
    execute format('grant execute on function %s to authenticated, service_role', f.sig);
  end loop;
end $$;

create trigger profiles_lock_role before update on public.profiles for each row execute function public.lock_profile_role();

-- ---------- row level security ----------
alter table public.contact_views enable row level security;
alter table public.subscriptions enable row level security;
alter table public.profiles enable row level security;
alter table public.listings enable row level security;
alter table public.listing_contacts enable row level security;
alter table public.admins enable row level security;
alter table public.app_settings enable row level security;
alter table public.conversations enable row level security;
alter table public.messages enable row level security;
alter table public.push_subscriptions enable row level security;
alter table public.app_secrets enable row level security;

create policy "read settings" on public.app_settings for select to authenticated using (true);
create policy "profiles read" on public.profiles for select to authenticated using (id = (select auth.uid()) or (select is_current_user_admin()));
create policy "choose role once" on public.profiles for insert to authenticated with check (id = (select auth.uid()));
create policy "update own profile" on public.profiles for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));
create policy "listings read" on public.listings for select to authenticated
  using (owner_id = (select auth.uid()) or (active and (select my_role()) = 'trader') or (select is_current_user_admin()));
create policy "owner inserts listing" on public.listings for insert to authenticated with check (owner_id = (select auth.uid()) and (select my_role()) = 'owner');
create policy "owner updates listing" on public.listings for update to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()) and (select my_role()) = 'owner');
create policy "owner deletes listing" on public.listings for delete to authenticated using (owner_id = (select auth.uid()));
create policy "contacts read" on public.listing_contacts for select to authenticated
  using (exists (select 1 from listings l where l.id = listing_id and l.owner_id = (select auth.uid())) or (select is_current_user_admin()));
create policy "contacts insert" on public.listing_contacts for insert to authenticated
  with check (exists (select 1 from listings l where l.id = listing_id and l.owner_id = (select auth.uid())));
create policy "contacts update" on public.listing_contacts for update to authenticated
  using (exists (select 1 from listings l where l.id = listing_id and l.owner_id = (select auth.uid())));
create policy "contacts delete" on public.listing_contacts for delete to authenticated
  using (exists (select 1 from listings l where l.id = listing_id and l.owner_id = (select auth.uid())));
create policy "views read" on public.contact_views for select to authenticated using (trader_id = (select auth.uid()) or (select is_current_user_admin()));
create policy "subscriptions read" on public.subscriptions for select to authenticated using (user_id = (select auth.uid()) or (select is_current_user_admin()));
create policy "participants read conversations" on public.conversations for select to authenticated
  using (trader_id = (select auth.uid()) or owner_id = (select auth.uid()));
create policy "participants read messages" on public.messages for select to authenticated
  using (recipient_id = (select auth.uid()) or sender_id = (select auth.uid()));

-- ---------- storage ----------
insert into storage.buckets (id, name, public) values ('vessel-photos', 'vessel-photos', true) on conflict (id) do nothing;
create policy "owners upload own photos" on storage.objects for insert to authenticated
  with check (bucket_id = 'vessel-photos' and (storage.foldername(name))[1] = (auth.uid())::text);
create policy "owners update own photos" on storage.objects for update to authenticated
  using (bucket_id = 'vessel-photos' and (storage.foldername(name))[1] = (auth.uid())::text);
create policy "owners delete own photos" on storage.objects for delete to authenticated
  using (bucket_id = 'vessel-photos' and (storage.foldername(name))[1] = (auth.uid())::text);

-- ---------- realtime ----------
alter publication supabase_realtime add table public.messages;
