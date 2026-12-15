create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, is_admin, plan)
  values (new.id, new.email, lower(new.email) = 'manoto53@gmail.com', case when lower(new.email) = 'manoto53@gmail.com' then 'pro' else 'free' end)
  on conflict do nothing;
  return new;
end $$;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
