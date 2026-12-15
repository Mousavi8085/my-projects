
create table public.dev_accounts (
  id uuid primary key default gen_random_uuid(),
  label text not null,
  issuer_id text not null,
  key_id text not null,
  team_name text,
  status text not null default 'new' check (status in ('new','ok','error','paused','dead')),
  iphone_limit int not null default 100,
  ipad_limit int not null default 100,
  iphones_used int not null default 0,
  ipads_used int not null default 0,
  renew_at date,
  last_error text,
  checked_at timestamptz,
  created_at timestamptz not null default now(),
  unique (issuer_id, key_id)
);
alter table public.dev_accounts enable row level security;
create policy dev_accounts_admin_sel on public.dev_accounts for select using (public.is_admin());
create policy dev_accounts_admin_upd on public.dev_accounts for update using (public.is_admin()) with check (public.is_admin());
create policy dev_accounts_admin_del on public.dev_accounts for delete using (public.is_admin());

create table public.devices (
  id uuid primary key default gen_random_uuid(),
  udid text not null unique,
  product text,
  ios_version text,
  serial text,
  device_name text,
  device_class text not null default 'IPHONE' check (device_class in ('IPHONE','IPAD','OTHER')),
  user_id uuid references auth.users(id) on delete set null,
  account_id uuid references public.dev_accounts(id) on delete set null,
  asc_device_id text,
  status text not null default 'pending' check (status in ('pending','registered','no_slots','failed')),
  last_error text,
  created_at timestamptz not null default now(),
  registered_at timestamptz
);
create index devices_account_idx on public.devices(account_id);
create index devices_user_idx on public.devices(user_id);
alter table public.devices enable row level security;
create policy devices_sel on public.devices for select using (public.is_admin() or user_id = auth.uid());
create policy devices_admin_del on public.devices for delete using (public.is_admin());

create table public.udid_sessions (
  token text primary key,
  user_id uuid references auth.users(id) on delete cascade,
  device_id uuid references public.devices(id) on delete set null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '2 hours'
);
alter table public.udid_sessions enable row level security;

-- Apple keys live in Vault; only service_role can reach them.
create table public.dev_account_secrets (
  account_id uuid primary key references public.dev_accounts(id) on delete cascade,
  secret_id uuid not null
);
alter table public.dev_account_secrets enable row level security;

create or replace function public.dev_key_put(p_account uuid, p_p8 text) returns void
language plpgsql security definer set search_path = public, vault as $$
declare sid uuid;
begin
  select secret_id into sid from public.dev_account_secrets where account_id = p_account;
  if sid is null then
    sid := vault.create_secret(p_p8, 'asc_key_' || p_account::text, 'App Store Connect API key');
    insert into public.dev_account_secrets(account_id, secret_id) values (p_account, sid);
  else
    perform vault.update_secret(sid, p_p8);
  end if;
end $$;

create or replace function public.dev_key_get(p_account uuid) returns text
language sql security definer set search_path = public, vault as $$
  select ds.decrypted_secret from vault.decrypted_secrets ds
  join public.dev_account_secrets s on s.secret_id = ds.id where s.account_id = p_account
$$;

create or replace function public.dev_key_drop() returns trigger
language plpgsql security definer set search_path = public, vault as $$
begin
  delete from vault.secrets where id in (select secret_id from public.dev_account_secrets where account_id = old.id);
  return old;
end $$;
create trigger dev_accounts_key_drop before delete on public.dev_accounts for each row execute function public.dev_key_drop();

-- Atomically reserve one slot on the first healthy account with room.
create or replace function public.claim_dev_slot(p_class text) returns uuid
language plpgsql security definer set search_path = public as $$
declare aid uuid;
begin
  if p_class = 'IPAD' then
    update public.dev_accounts set ipads_used = ipads_used + 1
     where id = (select id from public.dev_accounts where status = 'ok' and ipads_used < ipad_limit order by created_at limit 1 for update skip locked)
     returning id into aid;
  else
    update public.dev_accounts set iphones_used = iphones_used + 1
     where id = (select id from public.dev_accounts where status = 'ok' and iphones_used < iphone_limit order by created_at limit 1 for update skip locked)
     returning id into aid;
  end if;
  return aid;
end $$;

revoke all on function public.dev_key_put(uuid, text) from public, anon, authenticated;
revoke all on function public.dev_key_get(uuid) from public, anon, authenticated;
revoke all on function public.claim_dev_slot(text) from public, anon, authenticated;
revoke all on function public.dev_key_drop() from public, anon, authenticated;
grant execute on function public.dev_key_put(uuid, text) to service_role;
grant execute on function public.dev_key_get(uuid) to service_role;
grant execute on function public.claim_dev_slot(text) to service_role;
