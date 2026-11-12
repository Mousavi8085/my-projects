-- Chat only while the vessel listing is active; owners can message traders.
create or replace function my_conversations() returns json
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'not_authenticated'; end if;
  return (select coalesce(json_agg(x order by x.last_at desc nulls last), '[]'::json) from (
    select c.id, c.listing_id, l.vessel_name, l.active as listing_active, c.last_message_at as last_at,
      (select m.body from messages m where m.conversation_id = c.id order by m.id desc limit 1) as last_body,
      (select count(*) from messages m where m.conversation_id = c.id and m.sender_id <> uid and m.read_at is null) as unread,
      case when c.owner_id = uid then 'owner' else 'trader' end as me,
      json_build_object('name', p.full_name, 'company', p.company, 'work_field', p.work_field, 'country', p.country,
        'vessel_name', p.vessel_name, 'role', p.role) as other
    from conversations c
    join listings l on l.id = c.listing_id
    join profiles p on p.id = case when c.owner_id = uid then c.trader_id else c.owner_id end
    where (c.owner_id = uid and exists (select 1 from messages m where m.conversation_id = c.id))
       or c.trader_id = uid) x);
end $$;

create or replace function send_message(p_conv uuid, p_body text) returns bigint
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); c record; mid bigint; body text := btrim(coalesce(p_body, ''));
begin
  if uid is null then raise exception 'not_authenticated'; end if;
  select * into c from conversations where id = p_conv and (trader_id = uid or owner_id = uid);
  if c.id is null then raise exception 'forbidden'; end if;
  if not exists (select 1 from listings where id = c.listing_id and active) then raise exception 'listing_inactive'; end if;
  if char_length(body) < 1 or char_length(body) > 2000 then raise exception 'bad_message'; end if;
  if (select count(*) from messages where sender_id = uid and created_at > now() - interval '1 minute') >= 30 then
    raise exception 'rate_limited'; end if;
  insert into messages (conversation_id, sender_id, body) values (c.id, uid, body) returning id into mid;
  update conversations set last_message_at = now() where id = c.id;
  return mid;
end $$;

-- Traders an owner can write to (only while the owner's listing is active).
create or replace function list_traders() returns json
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid();
begin
  if uid is null or not exists (select 1 from listings where owner_id = uid and active) then return '[]'::json; end if;
  return (select coalesce(json_agg(json_build_object('id', p.id, 'name', p.full_name, 'company', p.company,
            'work_field', p.work_field, 'country', p.country) order by p.created_at desc), '[]'::json)
          from profiles p where p.role = 'trader' and p.onboarded);
end $$;

create or replace function owner_start_conversation(p_trader uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); l record; cid uuid;
begin
  select id into l from listings where owner_id = uid and active;
  if uid is null or l.id is null then raise exception 'listing_inactive'; end if;
  if not exists (select 1 from profiles where id = p_trader and role = 'trader') then raise exception 'not_found'; end if;
  insert into conversations (listing_id, trader_id, owner_id) values (l.id, p_trader, uid)
  on conflict (listing_id, trader_id) do nothing;
  select id into cid from conversations where listing_id = l.id and trader_id = p_trader;
  return cid;
end $$;

-- Signing out (or any later call) deactivates the owner's listing.
create or replace function deactivate_my_listing() returns void
language sql security definer set search_path = public as $$
  update listings set active = false where owner_id = auth.uid();
$$;

revoke execute on function list_traders(), owner_start_conversation(uuid), deactivate_my_listing() from anon, public;
grant execute on function list_traders(), owner_start_conversation(uuid), deactivate_my_listing() to authenticated;
