-- Relo upgrade: seller details, proof of ID and ship-from address (all private).
-- Run ONCE: Supabase dashboard > SQL Editor > New query > paste all of this > Run. Safe to run again.
--
-- HOW TO CHECK A SELLER (you, the Relo owner):
--   1. Table Editor > sellers: open the row that says "pending".
--   2. Storage > ids > the folder named like that row's id: look at the ID photo and the selfie.
--      Check that the name, id_type and id_number in the row match the photo, and that the ID hasn't expired.
--   3. Back in the row, set status to "approved" (they get a Verified badge)
--      or "rejected" (they can't list items; write the reason in "note", they will see it).

create table if not exists sellers (
  id uuid primary key references auth.users on delete cascade,
  legal_name text not null check (char_length(legal_name) between 2 and 80),   -- as on the ID
  phone text not null check (phone ~ '^[0-9+]{9,15}$'),
  -- where the parcels are sent from
  line text not null check (char_length(line) between 1 and 200),
  subdistrict text not null,
  district text not null,
  province text not null,
  area_en text,
  postcode text not null check (postcode ~ '^[0-9]{5}$'),
  lat double precision,
  lng double precision,
  -- proof of ID: file names in the private "ids" bucket
  id_photo text not null,
  selfie text not null,
  consent_at timestamptz not null default now(),
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  note text,                                                                   -- why it was rejected
  submitted_at timestamptz not null default now()
);

-- Which ID it is, and its number (any official government ID)
alter table sellers add column if not exists id_type text check (id_type in ('thai_id','passport','driver','other'));
alter table sellers add column if not exists id_number text check (id_number ~ '^[A-Z0-9]{4,20}$');

-- Sellers can read their own row only. Nobody can write to it directly: seller_submit() below does that,
-- so people can't approve themselves.
alter table sellers enable row level security;
drop policy if exists "sellers own read" on sellers;
create policy "sellers own read" on sellers for select to authenticated using (id = auth.uid());
revoke all on sellers from anon, authenticated;
grant select on sellers to authenticated;

-- Private bucket for the ID photos (public = false). You can only reach your own folder.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('ids', 'ids', false, 5242880, array['image/jpeg'])
  on conflict (id) do update set public = false, file_size_limit = 5242880, allowed_mime_types = array['image/jpeg'];
drop policy if exists "ids read own" on storage.objects;
create policy "ids read own" on storage.objects for select to authenticated
  using (bucket_id = 'ids' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "ids upload own" on storage.objects;
create policy "ids upload own" on storage.objects for insert to authenticated
  with check (bucket_id = 'ids' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "ids delete own" on storage.objects;
create policy "ids delete own" on storage.objects for delete to authenticated
  using (bucket_id = 'ids' and (storage.foldername(name))[1] = auth.uid()::text);

-- Send or change your seller details. A new name or new ID photos go back to "pending";
-- a new phone or address keeps the status you have.
create or replace function seller_submit(p jsonb) returns sellers
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); cur sellers; r sellers; f text; again boolean;
begin
  if me is null then raise exception 'not logged in'; end if;
  if coalesce((p->>'consent')::boolean, false) is not true then raise exception 'Consent is needed'; end if;
  foreach f in array array[coalesce(p->>'id_photo',''), coalesce(p->>'selfie','')] loop
    if split_part(f, '/', 1) <> me::text
       or not exists (select 1 from storage.objects o where o.bucket_id = 'ids' and o.name = f) then
      raise exception 'ID photos are missing'; end if;
  end loop;
  if p->>'id_photo' = p->>'selfie' then raise exception 'ID photos are missing'; end if;
  if p->>'id_type' is null or p->>'id_number' is null then raise exception 'ID type and number are needed'; end if;
  if p->>'id_type' = 'thai_id' and p->>'id_number' !~ '^[0-9]{13}$' then raise exception 'A Thai ID number has 13 digits'; end if;
  select * into cur from sellers where id = me for update;
  again := cur.id is null or cur.legal_name <> trim(p->>'legal_name')
    or cur.id_photo <> p->>'id_photo' or cur.selfie <> p->>'selfie'
    or cur.id_type is distinct from p->>'id_type' or cur.id_number is distinct from p->>'id_number';
  insert into sellers as s (id, legal_name, phone, line, subdistrict, district, province, area_en, postcode, lat, lng, id_photo, selfie, id_type, id_number)
    values (me, trim(p->>'legal_name'), p->>'phone', trim(p->>'line'), p->>'subdistrict', p->>'district', p->>'province',
      p->>'area_en', p->>'postcode', (p->>'lat')::double precision, (p->>'lng')::double precision, p->>'id_photo', p->>'selfie', p->>'id_type', p->>'id_number')
  on conflict (id) do update set
    legal_name = excluded.legal_name, phone = excluded.phone, line = excluded.line, subdistrict = excluded.subdistrict,
    district = excluded.district, province = excluded.province, area_en = excluded.area_en, postcode = excluded.postcode,
    lat = excluded.lat, lng = excluded.lng, id_photo = excluded.id_photo, selfie = excluded.selfie, id_type = excluded.id_type, id_number = excluded.id_number,
    status = case when again then 'pending' else s.status end,
    note = case when again then null else s.note end,
    submitted_at = case when again then now() else s.submitted_at end,
    consent_at = case when again then now() else s.consent_at end
  returning * into r;
  return r;
end $$;
revoke all on function seller_submit(jsonb) from public, anon;
grant execute on function seller_submit(jsonb) to authenticated;

create table if not exists app_settings (key text primary key, value boolean not null);
alter table app_settings enable row level security;
drop policy if exists "settings read" on app_settings;
create policy "settings read" on app_settings for select using (true);
revoke all on app_settings from anon, authenticated;
grant select on app_settings to anon, authenticated;
insert into app_settings values ('seller_check', true) on conflict (key) do nothing;

-- Who may list items: anyone who has sent their details and wasn't rejected.
-- While app_settings.seller_check is false (see upgrade-seller-switch.sql), anyone logged in may list.
-- To make sellers wait for your approval first, change the list below to ('approved')
-- and set SV_WAIT to true in js/verify.js.
create or replace function can_sell() returns boolean
language sql stable security definer set search_path = public as $$
  select auth.uid() is not null and (
    coalesce((select value from app_settings where key = 'seller_check'), true) = false
    or exists (select 1 from sellers where id = auth.uid() and status in ('pending','approved')))
$$;
revoke all on function can_sell() from public, anon;
grant execute on function can_sell() to authenticated;

drop policy if exists "listings insert own" on listings;
create policy "listings insert own" on listings for insert to authenticated
  with check (seller = auth.uid() and can_sell());

-- Shoppers only learn whether a seller is verified, nothing else.
create or replace function seller_verified(uid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from sellers where id = uid and status = 'approved')
$$;
revoke all on function seller_verified(uuid) from public;
grant execute on function seller_verified(uuid) to anon, authenticated;

notify pgrst, 'reload schema';
