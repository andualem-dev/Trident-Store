-- Public storage bucket for item photos
insert into storage.buckets (id, name, public)
values ('item-photos', 'item-photos', true)
on conflict (id) do nothing;

-- Authenticated staff can read & upload item photos
create policy "item photos read" on storage.objects
  for select to authenticated using (bucket_id = 'item-photos');

create policy "item photos upload" on storage.objects
  for insert to authenticated with check (bucket_id = 'item-photos');

create policy "item photos update" on storage.objects
  for update to authenticated using (bucket_id = 'item-photos') with check (bucket_id = 'item-photos');

create policy "item photos delete" on storage.objects
  for delete to authenticated using (bucket_id = 'item-photos');
