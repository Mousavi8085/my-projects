
alter table public.apps add column as_country text;
alter table public.profiles add column tg_chat_id bigint, add column tg_link_code text;

create or replace function public.profiles_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() and current_user <> 'service_role' then
    new.is_admin := old.is_admin;
    new.plan := old.plan;
    new.email := old.email;
    new.tg_chat_id := old.tg_chat_id;
    new.tg_link_code := old.tg_link_code;
  end if;
  return new;
end $$;
revoke execute on function public.profiles_guard() from public, anon, authenticated;

-- check a link as soon as it is added or changed
create or replace function public.appstore_check_now() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if coalesce(new.appstore, '') <> '' and (tg_op = 'INSERT' or new.appstore is distinct from old.appstore) then
    perform net.http_post(
      url := 'https://tfakhjzwxsvbcfuiqhrg.supabase.co/functions/v1/appstore-monitor',
      headers := '{"Content-Type":"application/json","apikey":"sb_publishable_7l563GFjobOZUWgx_ABTbw_E9lm4M3J"}'::jsonb,
      body := jsonb_build_object('app_id', new.id),
      timeout_milliseconds := 60000);
  end if;
  return new;
end $$;
revoke execute on function public.appstore_check_now() from public, anon, authenticated;
create trigger apps_appstore_check after insert or update of appstore on public.apps
  for each row execute function public.appstore_check_now();
