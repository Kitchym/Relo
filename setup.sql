-- Relo database setup for Supabase
-- Run in Supabase: SQL Editor > New query > paste > Run
-- This file holds NO passwords or secret keys. Keep it that way.

-- 1. Tables
create table profiles (
  id uuid primary key references auth.users on delete cascade,
  name text not null default 'user'
);

create table listings (
  id bigint generated always as identity primary key,
  seller uuid not null references auth.users default auth.uid(),
  title text not null,
  price int not null check (price > 0),
  data jsonb not null default '{}',  -- brand, category, size, condition, gender, color, location
  created_at timestamptz default now()
);

create table offers (
  id bigint generated always as identity primary key,
  listing bigint not null references listings(id) on delete cascade,
  buyer uuid not null references auth.users default auth.uid(),
  seller uuid not null references auth.users,
  amount int not null check (amount > 0),
  status text not null default 'pending'
    check (status in ('pending','accepted','declined','countered')),
  created_at timestamptz default now()
);

create table messages (
  id bigint generated always as identity primary key,
  offer bigint not null references offers(id) on delete cascade,
  sender uuid not null references auth.users default auth.uid(),
  body text not null check (length(body) between 1 and 1000),
  created_at timestamptz default now()
);

-- 2. Privacy rules (Row Level Security)
alter table profiles enable row level security;
alter table listings enable row level security;
alter table offers enable row level security;
alter table messages enable row level security;

create policy "profiles read" on profiles for select to authenticated using (true);
create policy "profiles insert own" on profiles for insert to authenticated with check (id = auth.uid());
create policy "profiles update own" on profiles for update to authenticated using (id = auth.uid());

create policy "listings read" on listings for select using (true);
create policy "listings insert own" on listings for insert to authenticated with check (seller = auth.uid());
create policy "listings update own" on listings for update to authenticated using (seller = auth.uid());
create policy "listings delete own" on listings for delete to authenticated using (seller = auth.uid());

create policy "offers read parties" on offers for select to authenticated
  using (buyer = auth.uid() or seller = auth.uid());
create policy "offers insert buyer" on offers for insert to authenticated
  with check (buyer = auth.uid() and buyer <> seller
    and seller = (select l.seller from listings l where l.id = listing));
create policy "offers update seller" on offers for update to authenticated
  using (seller = auth.uid());

create policy "messages read parties" on messages for select to authenticated
  using (exists (select 1 from offers o where o.id = offer and auth.uid() in (o.buyer, o.seller)));
create policy "messages insert parties" on messages for insert to authenticated
  with check (sender = auth.uid()
    and exists (select 1 from offers o where o.id = offer and auth.uid() in (o.buyer, o.seller)));

-- 3. Live updates for chat
alter publication supabase_realtime add table messages, offers;

-- 4. Permissions (fixes "permission denied for table ...")
grant usage on schema public to anon, authenticated;
grant select on listings to anon, authenticated;
grant insert, update, delete on listings to authenticated;
grant select, insert, update on profiles to authenticated;
grant select, insert, update on offers to authenticated;
grant select, insert on messages to authenticated;
grant usage, select on all sequences in schema public to authenticated;
