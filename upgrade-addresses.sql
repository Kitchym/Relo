-- Relo upgrade: saved delivery addresses (private).
-- Run ONCE: Supabase dashboard > SQL Editor > New query > paste all of this > Run. Safe to run again.

create table if not exists addresses (
  id bigint generated always as identity primary key,
  owner uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  phone text not null check (phone ~ '^[0-9+]{9,15}$'),
  line text not null check (char_length(line) between 1 and 200),   -- house no., building, street
  subdistrict text not null,                                         -- Thai names (what couriers use)
  district text not null,
  province text not null,
  area_en text,                                                      -- the same area in English, for display
  postcode text not null check (postcode ~ '^[0-9]{5}$'),
  lat double precision,                                              -- optional map pin
  lng double precision,
  is_default boolean not null default false,
  created_at timestamptz default now()
);

-- Private: only you can see or change your addresses. Nobody else, not even sellers.
-- (When real orders are added, the address picked for an order will be shared with that order's seller only.)
alter table addresses enable row level security;
drop policy if exists "addresses own read" on addresses;
create policy "addresses own read" on addresses for select to authenticated using (owner = auth.uid());
drop policy if exists "addresses own insert" on addresses;
create policy "addresses own insert" on addresses for insert to authenticated with check (owner = auth.uid());
drop policy if exists "addresses own update" on addresses;
create policy "addresses own update" on addresses for update to authenticated using (owner = auth.uid()) with check (owner = auth.uid());
drop policy if exists "addresses own delete" on addresses;
create policy "addresses own delete" on addresses for delete to authenticated using (owner = auth.uid());
revoke all on addresses from anon;
grant select, insert, update, delete on addresses to authenticated;

notify pgrst, 'reload schema';
