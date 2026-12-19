-- Relo upgrade: listing photos (stored in Supabase Storage, up to 8 per listing).
-- Run this ONCE: Supabase dashboard > SQL Editor > New query > paste all of this > Run.
-- It is safe to run again. New databases don't need it: setup.sql already includes it.

-- A public "photos" bucket: anyone can view listing photos.
insert into storage.buckets (id, name, public) values ('photos', 'photos', true)
  on conflict (id) do update set public = true;

-- Logged-in members can upload only into their own folder (photos/<their user id>/...),
-- and can delete only their own photos.
drop policy if exists "photos read" on storage.objects;
create policy "photos read" on storage.objects for select
  using (bucket_id = 'photos');
drop policy if exists "photos upload own" on storage.objects;
create policy "photos upload own" on storage.objects for insert to authenticated
  with check (bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "photos delete own" on storage.objects;
create policy "photos delete own" on storage.objects for delete to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text);
