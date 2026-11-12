-- Vessel photos: public-read bucket, each owner writes only inside their own folder.
alter table listings add column if not exists photo_url text;
insert into storage.buckets (id, name, public) values ('vessel-photos', 'vessel-photos', true)
  on conflict (id) do nothing;
create policy "owners upload own photos" on storage.objects for insert to authenticated
  with check (bucket_id = 'vessel-photos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "owners update own photos" on storage.objects for update to authenticated
  using (bucket_id = 'vessel-photos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "owners delete own photos" on storage.objects for delete to authenticated
  using (bucket_id = 'vessel-photos' and (storage.foldername(name))[1] = auth.uid()::text);
