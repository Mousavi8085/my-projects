
create or replace function public.apps_guard() returns trigger
language plpgsql security definer set search_path = public as $$
declare br text;
begin
  new.updated_at := now();
  if not public.is_admin() and current_user <> 'service_role' then
    if tg_op = 'INSERT' then
      new.owner := auth.uid();
      new.verified := false;
      new.as_status := 'unknown'; new.as_checked_at := null; new.as_track_id := null; new.as_name := null; new.as_country := null;
    else
      new.owner := old.owner;
      new.verified := old.verified;
      new.as_status := old.as_status; new.as_checked_at := old.as_checked_at; new.as_track_id := old.as_track_id; new.as_name := old.as_name; new.as_country := old.as_country;
      if new.domain is distinct from old.domain then new.verified := false; end if;
      if new.status = 'pub' and old.status <> 'pub' then new.status := old.status; end if;
    end if;
    if new.status in ('pub','review') and not new.verified then new.status := 'draft'; end if;
    if tg_op = 'INSERT' or new.name is distinct from old.name or new.domain is distinct from old.domain then
      br := public.brand_conflict(new.name, new.domain);
      if br is not null then
        raise exception 'Защищённый бренд «%»', br using errcode = 'P0001';
      end if;
    end if;
  end if;
  if tg_op = 'UPDATE' and new.appstore is distinct from old.appstore then
    new.as_status := 'unknown'; new.as_track_id := null; new.as_checked_at := null; new.as_name := null; new.as_country := null;
  end if;
  return new;
end $$;
revoke execute on function public.apps_guard() from public, anon, authenticated;
