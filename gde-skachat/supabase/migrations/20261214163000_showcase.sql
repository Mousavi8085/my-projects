
create table public.banners (
  id uuid primary key default gen_random_uuid(),
  title text not null default '',
  subtitle text not null default '',
  image_url text,
  bg text not null default '#0A84FF',
  app_id uuid references public.apps(id) on delete set null,
  url text not null default '',
  starts_at date,
  ends_at date,
  active boolean not null default true,
  sort int not null default 0,
  views bigint not null default 0,
  clicks bigint not null default 0,
  created_at timestamptz not null default now()
);
create table public.collections (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(title) between 1 and 60),
  app_ids uuid[] not null default '{}',
  sort int not null default 0,
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create table public.showcase (
  slot text primary key check (slot in ('hero','top')),
  app_ids uuid[] not null default '{}'
);
insert into public.showcase (slot) values ('hero'), ('top');

alter table public.banners enable row level security;
alter table public.collections enable row level security;
alter table public.showcase enable row level security;

create policy "banners public live" on public.banners for select to anon, authenticated
  using ((active and (starts_at is null or starts_at <= current_date) and (ends_at is null or ends_at >= current_date)) or (select public.is_admin()));
create policy "banners admin write" on public.banners for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

create policy "collections public" on public.collections for select to anon, authenticated
  using (active or (select public.is_admin()));
create policy "collections admin write" on public.collections for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

create policy "showcase public" on public.showcase for select to anon, authenticated using (true);
create policy "showcase admin write" on public.showcase for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

create or replace function public.banner_hit(p_id uuid, p_click boolean) returns void
language sql security definer set search_path = public as $$
  update public.banners set views = views + (case when p_click then 0 else 1 end), clicks = clicks + (case when p_click then 1 else 0 end)
  where id = p_id and active
$$;
revoke execute on function public.banner_hit(uuid, boolean) from public;
grant execute on function public.banner_hit(uuid, boolean) to anon, authenticated;
