-- adds listing position/country to my_conversations
create or replace function my_conversations() returns json
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'not_authenticated'; end if;
  return (select coalesce(json_agg(x order by x.last_at desc nulls last), '[]'::json) from (
    select c.id, c.listing_id, l.vessel_name, l.active as listing_active, l.position as listing_position, l.country as listing_country, c.last_message_at as last_at,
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

