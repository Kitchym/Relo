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

-- 5. Custom offers (max 60% off) and counteroffers (same as upgrade-offers.sql)
-- The seller's latest counteroffer. "amount" stays the buyer's latest offer.
alter table offers add column if not exists counter int check (counter > 0);

-- Offers must be between 40% of the price (60% off) and the full price
drop policy if exists "offers insert buyer" on offers;
create policy "offers insert buyer" on offers for insert to authenticated
  with check (buyer = auth.uid() and buyer <> seller and status = 'pending' and counter is null
    and exists (select 1 from listings l where l.id = offers.listing and l.seller = offers.seller
      and offers.amount <= l.price and offers.amount * 10 >= l.price * 4));

-- Nobody edits offers directly any more: accept / decline / counter go through respond_offer below,
-- which checks whose turn it is and that the amounts make sense.
drop policy if exists "offers update seller" on offers;
revoke update on offers from authenticated;

create or replace function respond_offer(oid bigint, act text, amt int default null)
returns offers language plpgsql security definer set search_path = public as $$
declare o offers; p int; me uuid := auth.uid();
begin
  select * into o from offers where id = oid for update;
  if o.id is null or me is null or me not in (o.buyer, o.seller) then raise exception 'Offer not found'; end if;
  select price into p from listings where id = o.listing;

  if o.status = 'pending' and me = o.seller then          -- seller's turn
    if act = 'accept' then update offers set status = 'accepted' where id = oid;
    elsif act = 'decline' then update offers set status = 'declined' where id = oid;
    elsif act = 'counter' then
      if amt is null or amt <= o.amount or amt >= coalesce(o.counter, p) then
        raise exception 'A counteroffer must be above the buyer''s offer and below your last price'; end if;
      update offers set status = 'countered', counter = amt where id = oid;
    else raise exception 'Unknown action'; end if;

  elsif o.status = 'countered' and me = o.buyer then      -- buyer's turn
    if act = 'accept' then update offers set status = 'accepted', amount = o.counter where id = oid;
    elsif act = 'decline' then update offers set status = 'declined' where id = oid;
    elsif act = 'counter' then
      if amt is null or amt <= o.amount or amt >= o.counter or amt * 10 < p * 4 then
        raise exception 'A counteroffer must be above your last offer and below the seller''s price'; end if;
      update offers set status = 'pending', amount = amt where id = oid;
    else raise exception 'Unknown action'; end if;

  else raise exception 'It is not your turn to respond to this offer'; end if;

  select * into o from offers where id = oid;
  return o;
end $$;

revoke all on function respond_offer(bigint, text, int) from public, anon;
grant execute on function respond_offer(bigint, text, int) to authenticated;
