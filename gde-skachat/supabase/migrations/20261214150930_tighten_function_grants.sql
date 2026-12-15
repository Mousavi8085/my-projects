
revoke execute on function public.apps_guard() from public, anon, authenticated;
revoke execute on function public.profiles_guard() from public, anon, authenticated;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.my_app_stats() from public, anon;
grant execute on function public.my_app_stats() to authenticated;
-- seed demo app support: allow admin email flag later
