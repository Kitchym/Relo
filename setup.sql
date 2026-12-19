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

-- 5. Custom offers (max 60% off), counteroffers, one chat per buyer per item (same as upgrade-offers.sql)
-- The seller's latest counteroffer. "amount" stays the buyer's latest offer.
alter table offers add column if not exists counter int check (counter > 0);

-- One chat per buyer per item: merge older duplicate offers into the first one
-- (it takes the newest offer's price and status, and all the messages).
update offers k set amount = n.amount, status = n.status, counter = n.counter
  from (select distinct on (listing, buyer) * from offers order by listing, buyer, id desc) n
  where k.listing = n.listing and k.buyer = n.buyer and k.id <> n.id
    and k.id = (select min(x.id) from offers x where x.listing = k.listing and x.buyer = k.buyer);
update messages m set offer = k.id
  from offers o, offers k
  where m.offer = o.id and k.listing = o.listing and k.buyer = o.buyer and k.id < o.id
    and k.id = (select min(x.id) from offers x where x.listing = o.listing and x.buyer = o.buyer);
delete from offers o using offers k where k.listing = o.listing and k.buyer = o.buyer and k.id < o.id;
create unique index if not exists offers_one_per_buyer on offers (listing, buyer);

-- Offers are made and answered only through the two functions below, which check the rules.
drop policy if exists "offers insert buyer" on offers;
drop policy if exists "offers update seller" on offers;
revoke insert, update on offers from authenticated;

-- Chat lines starting with § are offer events (written by the functions below); people can't type them.
drop policy if exists "messages insert parties" on messages;
create policy "messages insert parties" on messages for insert to authenticated
  with check (sender = auth.uid() and left(body, 1) <> '§'
    and exists (select 1 from offers o where o.id = offer and auth.uid() in (o.buyer, o.seller)));

-- Buyer makes an offer (between 40% of the price and the full price). If they already have a chat
-- for this item, the offer goes into that same chat.
create or replace function make_offer(lid bigint, amt int)
returns offers language plpgsql security definer set search_path = public as $$
declare o offers; l listings; me uuid := auth.uid();
begin
  select * into l from listings where id = lid;
  if l.id is null then raise exception 'Listing not found'; end if;
  if me is null or me = l.seller then raise exception 'You cannot make an offer on this item'; end if;
  if amt is null or amt > l.price or amt * 10 < l.price * 4 then
    raise exception 'Offers can be at most 60%% off'; end if;
  select * into o from offers where listing = lid and buyer = me for update;
  if o.id is null then
    insert into offers (listing, buyer, seller, amount) values (lid, me, l.seller, amt) returning * into o;
  elsif o.status = 'accepted' then raise exception 'Your offer on this item was already accepted';
  else
    update offers set amount = amt, status = 'pending', counter = null where id = o.id returning * into o;
  end if;
  insert into messages (offer, sender, body) values (o.id, me, '§offer ' || amt);
  return o;
end $$;

-- Accept / decline / counter. Seller answers a pending offer (or offers another price after declining);
-- buyer answers the seller's counteroffer.
create or replace function respond_offer(oid bigint, act text, amt int default null)
returns offers language plpgsql security definer set search_path = public as $$
declare o offers; p int; me uuid := auth.uid();
begin
  select * into o from offers where id = oid for update;
  if o.id is null or me is null or me not in (o.buyer, o.seller) then raise exception 'Offer not found'; end if;
  select price into p from listings where id = o.listing;

  if me = o.seller and (o.status = 'pending' or (o.status = 'declined' and act = 'counter')) then
    if act = 'accept' then update offers set status = 'accepted' where id = oid;
    elsif act = 'decline' then update offers set status = 'declined' where id = oid;
    elsif act = 'counter' then
      if amt is null or amt <= o.amount or amt >= (case when o.status = 'declined' then p else coalesce(o.counter, p) end) then
        raise exception 'A counteroffer must be above the buyer''s offer and below your last price'; end if;
      update offers set status = 'countered', counter = amt where id = oid;
    else raise exception 'Unknown action'; end if;

  elsif me = o.buyer and o.status = 'countered' then
    if act = 'accept' then update offers set status = 'accepted', amount = o.counter where id = oid;
    elsif act = 'decline' then update offers set status = 'declined' where id = oid;
    elsif act = 'counter' then
      if amt is null or amt <= o.amount or amt >= o.counter or amt * 10 < p * 4 then
        raise exception 'A counteroffer must be above your last offer and below the seller''s price'; end if;
      update offers set status = 'pending', amount = amt where id = oid;
    else raise exception 'Unknown action'; end if;

  else raise exception 'It is not your turn to respond to this offer'; end if;

  select * into o from offers where id = oid;
  insert into messages (offer, sender, body) values (oid, me,
    '§' || act || case when act = 'decline' then '' else ' ' || (case when o.status = 'countered' then o.counter else o.amount end) end);
  return o;
end $$;

revoke all on function make_offer(bigint, int) from public, anon;
grant execute on function make_offer(bigint, int) to authenticated;
revoke all on function respond_offer(bigint, text, int) from public, anon;
grant execute on function respond_offer(bigint, text, int) to authenticated;

-- Tell Supabase's API about the new functions straight away
notify pgrst, 'reload schema';

-- 6. Listing photos in Supabase Storage (same as upgrade-photos.sql)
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

-- 7. Usernames (same as upgrade-usernames.sql)
create unique index if not exists profiles_name_unique on profiles (lower(name)) where name <> 'user';

-- 3 to 20 characters, no spaces.
alter table profiles drop constraint if exists profiles_name_format;
alter table profiles add constraint profiles_name_format
  check (name = 'user' or (char_length(name) between 3 and 20 and name !~ '\s')) not valid;

notify pgrst, 'reload schema';

-- 8. Account profile and account deletion (same as upgrade-account.sql)
-- Profile details
alter table profiles add column if not exists bio text check (char_length(bio) <= 160);
alter table profiles add column if not exists loc text check (char_length(loc) <= 40);
alter table profiles add column if not exists avatar text;
alter table profiles add column if not exists created_at timestamptz default now();

-- Profiles are public (username, photo, bio, location), like on any marketplace,
-- so sellers' names can be shown to everyone. Only you can change yours.
drop policy if exists "profiles read" on profiles;
create policy "profiles read" on profiles for select using (true);
grant select on profiles to anon;

-- Delete my account: removes your offers and chats, your listings, your profile and your login.
-- (The app removes your photos first.)
create or replace function delete_account() returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not logged in'; end if;
  delete from offers where buyer = me or seller = me;   -- their chat messages go with them
  delete from listings where seller = me;
  delete from profiles where id = me;
  delete from auth.users where id = me;
end $$;
revoke all on function delete_account() from public, anon;
grant execute on function delete_account() to authenticated;

notify pgrst, 'reload schema';

-- 9. Log in with a username (same as upgrade-login.sql)
create table if not exists login_tries (
  name text not null,
  at timestamptz not null default now()
);
alter table login_tries enable row level security;
revoke all on login_tries from anon, authenticated;

-- Given a username and password, returns that account's email ONLY if the password is right
-- (so nobody can look up someone else's email). The app then logs in with that email as usual.
create or replace function login_email(uname text, pw text) returns text
language plpgsql security definer set search_path = public, extensions as $$
declare e text; h text;
begin
  delete from login_tries where at < now() - interval '1 day';
  if (select count(*) from login_tries where lower(name) = lower(uname) and at > now() - interval '15 minutes') >= 10 then
    raise exception 'too many tries';
  end if;
  select u.email, u.encrypted_password into e, h
    from auth.users u join profiles p on p.id = u.id
    where lower(p.name) = lower(uname) and p.name <> 'user';
  if e is null or h is null or crypt(pw, h) <> h then
    insert into login_tries (name) values (uname);
    return null;
  end if;
  return e;
end $$;
revoke all on function login_email(text, text) from public;
grant execute on function login_email(text, text) to anon, authenticated;

notify pgrst, 'reload schema';

-- 10. Saved delivery addresses (same as upgrade-addresses.sql)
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
