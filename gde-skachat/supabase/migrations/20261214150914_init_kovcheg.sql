
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  company text not null default '',
  tg text not null default '',
  plan text not null default 'free' check (plan in ('free','pro')),
  is_admin boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.apps (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null references public.profiles(id) on delete cascade,
  name text not null check (length(name) between 1 and 60),
  cat text not null default 'Другое',
  descr text not null default '',
  status text not null default 'review' check (status in ('draft','review','pub')),
  color text not null default '#0A84FF',
  domain text not null default '',
  verify_code text not null default '',
  verified boolean not null default false,
  web text not null default '',
  appstore text not null default '',
  icon_url text,
  shots text[] not null default '{}',
  full_desc text not null default '',
  whatsnew text not null default '',
  version text not null default '',
  size text not null default '',
  age text not null default '12+',
  langs text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index apps_owner_idx on public.apps(owner);
create index apps_status_idx on public.apps(status);

create table public.app_history (
  id bigint generated always as identity primary key,
  app_id uuid not null references public.apps(id) on delete cascade,
  t text not null,
  notified boolean not null default false,
  created_at timestamptz not null default now()
);
create index app_history_app_idx on public.app_history(app_id);

create table public.follows (
  app_id uuid not null references public.apps(id) on delete cascade,
  device_id text not null check (length(device_id) between 8 and 64),
  created_at timestamptz not null default now(),
  primary key (app_id, device_id)
);

create table public.app_events (
  id bigint generated always as identity primary key,
  app_id uuid not null references public.apps(id) on delete cascade,
  kind text not null check (kind in ('view','web','appstore','ark')),
  created_at timestamptz not null default now()
);
create index app_events_app_idx on public.app_events(app_id, created_at);

-- helpers
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select is_admin from public.profiles where id = auth.uid()), false)
$$;

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email) values (new.id, new.email) on conflict do nothing;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- non-admins cannot publish or change protected fields
create or replace function public.apps_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.updated_at := now();
  if not public.is_admin() then
    if tg_op = 'INSERT' then
      new.owner := auth.uid();
      if new.status = 'pub' then new.status := 'review'; end if;
    else
      new.owner := old.owner;
      if new.status = 'pub' and old.status <> 'pub' then new.status := old.status; end if;
    end if;
  end if;
  return new;
end $$;
create trigger apps_guard before insert or update on public.apps
  for each row execute function public.apps_guard();

create or replace function public.profiles_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then
    new.is_admin := old.is_admin;
    new.plan := old.plan;
    new.email := old.email;
  end if;
  return new;
end $$;
create trigger profiles_guard before update on public.profiles
  for each row execute function public.profiles_guard();

-- RLS
alter table public.profiles enable row level security;
alter table public.apps enable row level security;
alter table public.app_history enable row level security;
alter table public.follows enable row level security;
alter table public.app_events enable row level security;

create policy "own profile read" on public.profiles for select to authenticated using (id = (select auth.uid()) or (select public.is_admin()));
create policy "own profile update" on public.profiles for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy "public reads published" on public.apps for select to anon, authenticated using (status = 'pub');
create policy "owner reads own" on public.apps for select to authenticated using (owner = (select auth.uid()) or (select public.is_admin()));
create policy "owner inserts" on public.apps for insert to authenticated with check (owner = (select auth.uid()));
create policy "owner updates" on public.apps for update to authenticated using (owner = (select auth.uid()) or (select public.is_admin())) with check (owner = (select auth.uid()) or (select public.is_admin()));
create policy "owner deletes" on public.apps for delete to authenticated using (owner = (select auth.uid()) or (select public.is_admin()));

create policy "history readable" on public.app_history for select to anon, authenticated
  using (exists (select 1 from public.apps a where a.id = app_id and (a.status = 'pub' or a.owner = (select auth.uid()) or (select public.is_admin()))));
create policy "owner writes history" on public.app_history for insert to authenticated
  with check (exists (select 1 from public.apps a where a.id = app_id and (a.owner = (select auth.uid()) or (select public.is_admin()))));

create policy "anyone follows published" on public.follows for insert to anon, authenticated
  with check (exists (select 1 from public.apps a where a.id = app_id and a.status = 'pub'));
create policy "anyone logs events on published" on public.app_events for insert to anon, authenticated
  with check (exists (select 1 from public.apps a where a.id = app_id and a.status = 'pub'));

-- unfollow by device id (no select access needed)
create or replace function public.unfollow(p_app uuid, p_device text) returns void
language sql security definer set search_path = public as $$
  delete from public.follows where app_id = p_app and device_id = p_device
$$;

-- stats for the owner's apps
create or replace function public.my_app_stats() returns table (
  app_id uuid, followers bigint, views7 bigint[], web bigint, appstore bigint, ark bigint
) language sql stable security definer set search_path = public as $$
  select a.id,
    (select count(*) from public.follows f where f.app_id = a.id),
    array(select (select count(*) from public.app_events e where e.app_id = a.id and e.kind = 'view'
                   and e.created_at >= d and e.created_at < d + interval '1 day')
          from generate_series(current_date - 6, current_date, interval '1 day') d order by d),
    (select count(*) from public.app_events e where e.app_id = a.id and e.kind = 'web'),
    (select count(*) from public.app_events e where e.app_id = a.id and e.kind = 'appstore'),
    (select count(*) from public.app_events e where e.app_id = a.id and e.kind = 'ark')
  from public.apps a where a.owner = auth.uid()
$$;

grant execute on function public.unfollow(uuid, text) to anon, authenticated;
grant execute on function public.my_app_stats() to authenticated;
revoke execute on function public.my_app_stats() from anon;

-- storage
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('app-media', 'app-media', true, 2097152, array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;

create policy "media upload own folder" on storage.objects for insert to authenticated
  with check (bucket_id = 'app-media' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "media delete own folder" on storage.objects for delete to authenticated
  using (bucket_id = 'app-media' and (storage.foldername(name))[1] = (select auth.uid())::text);
