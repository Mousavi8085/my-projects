
create table public.tg_logins (
  token text primary key,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '10 minutes',
  status text not null default 'pending' check (status in ('pending','confirmed','denied','used')),
  tg_id bigint, tg_name text, tg_username text
);
alter table public.tg_logins enable row level security;

create table public.tg_users (
  tg_id bigint primary key,
  user_id uuid unique references auth.users(id) on delete cascade,
  name text not null default '',
  username text not null default '',
  chat_id bigint,
  notify boolean not null default true,
  created_at timestamptz not null default now()
);
alter table public.tg_users enable row level security;
create policy "own tg row" on public.tg_users for select to authenticated using (user_id = (select auth.uid()));

alter table public.follows add column user_id uuid references auth.users(id) on delete cascade;
create index follows_user_idx on public.follows(user_id);
drop policy "anyone follows published" on public.follows;
create policy "anyone follows published" on public.follows for insert to anon, authenticated
  with check (exists (select 1 from public.apps a where a.id = app_id and a.status = 'pub')
              and (user_id is null or user_id = (select auth.uid())));
create policy "own follows read" on public.follows for select to authenticated using (user_id = (select auth.uid()));
create policy "own follows delete" on public.follows for delete to authenticated using (user_id = (select auth.uid()));

alter table public.app_history add column tg_sent boolean not null default false;

-- send Telegram notifications to followers for public-facing events
create or replace function public.notify_history() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.t ~ '^(Удалено из App Store|Вернулось в App Store|Нет в App Store|Обновлена)'
     and exists (select 1 from public.apps a where a.id = new.app_id and a.status = 'pub') then
    perform net.http_post(
      url := 'https://tfakhjzwxsvbcfuiqhrg.supabase.co/functions/v1/tg-notify',
      headers := '{"Content-Type":"application/json","apikey":"sb_publishable_7l563GFjobOZUWgx_ABTbw_E9lm4M3J"}'::jsonb,
      body := jsonb_build_object('history_id', new.id),
      timeout_milliseconds := 30000);
  end if;
  return new;
end $$;
revoke execute on function public.notify_history() from public, anon, authenticated;
create trigger app_history_notify after insert on public.app_history for each row execute function public.notify_history();
