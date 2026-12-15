
create or replace function public.apps_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.updated_at := now();
  if not public.is_admin() and current_user <> 'service_role' then
    if tg_op = 'INSERT' then
      new.owner := auth.uid();
      new.verified := false;
      if new.status = 'pub' then new.status := 'review'; end if;
    else
      new.owner := old.owner;
      new.verified := old.verified;
      if new.domain is distinct from old.domain then new.verified := false; end if;
      if new.status = 'pub' and old.status <> 'pub' then new.status := old.status; end if;
    end if;
  end if;
  return new;
end $$;
revoke execute on function public.apps_guard() from public, anon, authenticated;
