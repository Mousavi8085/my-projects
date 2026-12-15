
-- inside SECURITY DEFINER triggers current_user is the owner, so detect the caller from the JWT instead
create or replace function public.is_trusted() returns boolean language sql stable set search_path = public as $$
  select coalesce(auth.role(), '') = 'service_role' or auth.uid() is null
$$;
do $$
declare s text;
begin
  select prosrc into s from pg_proc where proname='apps_guard' and pronamespace='public'::regnamespace;
  s := replace(s, 'current_user <> ''service_role''', 'not public.is_trusted()');
  execute format('create or replace function public.apps_guard() returns trigger language plpgsql security definer set search_path = public as %L', s);
  select prosrc into s from pg_proc where proname='profiles_guard' and pronamespace='public'::regnamespace;
  s := replace(s, 'current_user <> ''service_role''', 'not public.is_trusted()');
  execute format('create or replace function public.profiles_guard() returns trigger language plpgsql security definer set search_path = public as %L', s);
end $$;
revoke execute on function public.apps_guard() from public, anon, authenticated;
revoke execute on function public.profiles_guard() from public, anon, authenticated;
