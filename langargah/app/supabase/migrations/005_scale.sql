set search_path = public, extensions;

-- Scale readiness: indexes, cheaper RLS (auth.uid() evaluated once), one policy per action, recipient-filtered realtime.

-- role of the signed-in user, evaluated once per statement
create or replace function my_role() returns text
language sql stable security definer set search_path = public as $$
  select role from public.profiles where id = auth.uid()
$$;
revoke execute on function my_role() from anon, public;
grant execute on function my_role() to authenticated;

-- ---------- indexes ----------
create index if not exists contact_views_listing_idx on contact_views (listing_id);
create index if not exists messages_sender_idx on messages (sender_id);
create index if not exists push_subscriptions_user_idx on push_subscriptions (user_id);
create index if not exists listings_active_country_idx on listings (country, updated_at desc) where active;
create index if not exists messages_unread_idx on messages (conversation_id) where read_at is null;
create index if not exists conversations_last_idx on conversations (last_message_at desc);
create index if not exists profiles_role_idx on profiles (role) where onboarded;

-- ---------- messages: recipient column (cheap RLS + realtime filter) ----------
alter table messages add column if not exists recipient_id uuid references auth.users on delete cascade;
update messages m set recipient_id = case when m.sender_id = c.trader_id then c.owner_id else c.trader_id end
  from conversations c where c.id = m.conversation_id and m.recipient_id is null;
create index if not exists messages_recipient_idx on messages (recipient_id, id);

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
  insert into messages (conversation_id, sender_id, recipient_id, body)
    values (c.id, uid, case when uid = c.trader_id then c.owner_id else c.trader_id end, body) returning id into mid;
  update conversations set last_message_at = now() where id = c.id;
  return mid;
end $$;

-- ---------- policies: one per action, auth.uid() wrapped in select, authenticated only ----------
drop policy if exists "own profile read" on profiles;
drop policy if exists "admin full read profiles" on profiles;
drop policy if exists "choose role once" on profiles;
drop policy if exists "update own profile" on profiles;
create policy "profiles read" on profiles for select to authenticated
  using (id = (select auth.uid()) or (select is_current_user_admin()));
create policy "choose role once" on profiles for insert to authenticated with check (id = (select auth.uid()));
create policy "update own profile" on profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

drop policy if exists "owner manages listing" on listings;
drop policy if exists "traders read active listings" on listings;
drop policy if exists "admin full read listings" on listings;
create policy "listings read" on listings for select to authenticated
  using (owner_id = (select auth.uid()) or (active and (select my_role()) = 'trader') or (select is_current_user_admin()));
create policy "owner inserts listing" on listings for insert to authenticated
  with check (owner_id = (select auth.uid()) and (select my_role()) = 'owner');
create policy "owner updates listing" on listings for update to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()) and (select my_role()) = 'owner');
create policy "owner deletes listing" on listings for delete to authenticated using (owner_id = (select auth.uid()));

drop policy if exists "owner manages contact" on listing_contacts;
drop policy if exists "admin full read listing_contacts" on listing_contacts;
create policy "contacts read" on listing_contacts for select to authenticated
  using (exists (select 1 from listings l where l.id = listing_id and l.owner_id = (select auth.uid())) or (select is_current_user_admin()));
create policy "contacts insert" on listing_contacts for insert to authenticated
  with check (exists (select 1 from listings l where l.id = listing_id and l.owner_id = (select auth.uid())));
create policy "contacts update" on listing_contacts for update to authenticated
  using (exists (select 1 from listings l where l.id = listing_id and l.owner_id = (select auth.uid())));
create policy "contacts delete" on listing_contacts for delete to authenticated
  using (exists (select 1 from listings l where l.id = listing_id and l.owner_id = (select auth.uid())));

drop policy if exists "own views" on contact_views;
drop policy if exists "admin full read contact_views" on contact_views;
create policy "views read" on contact_views for select to authenticated
  using (trader_id = (select auth.uid()) or (select is_current_user_admin()));

drop policy if exists "own subscription" on subscriptions;
drop policy if exists "admin full read subscriptions" on subscriptions;
create policy "subscriptions read" on subscriptions for select to authenticated
  using (user_id = (select auth.uid()) or (select is_current_user_admin()));

drop policy if exists "participants read conversations" on conversations;
create policy "participants read conversations" on conversations for select to authenticated
  using (trader_id = (select auth.uid()) or owner_id = (select auth.uid()));

drop policy if exists "participants read messages" on messages;
create policy "participants read messages" on messages for select to authenticated
  using (recipient_id = (select auth.uid()) or sender_id = (select auth.uid()));

revoke execute on function is_current_user_admin() from anon;
alter function lock_profile_role() set search_path = public;
