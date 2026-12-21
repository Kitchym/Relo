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

-- Relo: orders (run once in Supabase: SQL Editor > New query > paste > Run)
-- One order = one parcel from one seller. Checkout makes one order per seller.
create table if not exists orders (
  id bigint generated always as identity primary key,
  buyer uuid not null default auth.uid() references auth.users on delete cascade,
  seller uuid references auth.users on delete set null,      -- null for the demo items
  seller_name text,
  items jsonb not null,            -- copy of what was bought: [{db, title, brand, size, price, photo}]
  item_total int not null check (item_total >= 0),
  ship_fee int not null check (ship_fee >= 0),
  total int not null check (total >= 0),
  courier text not null,
  address jsonb not null,          -- copy of the delivery address at the time of the order
  status text not null default 'paid' check (status in ('paid','shipped','delivered','cancelled')),
  tracking text,
  created_at timestamptz not null default now(),
  shipped_at timestamptz,
  delivered_at timestamptz
);
alter table orders enable row level security;

-- the buyer and the seller of an order can see it; nobody else
drop policy if exists "orders: buyer or seller reads" on orders;
create policy "orders: buyer or seller reads" on orders for select
  using (auth.uid() = buyer or auth.uid() = seller);
-- you can only place orders for yourself, and they always start as 'paid' with no tracking
drop policy if exists "orders: buyer places" on orders;
create policy "orders: buyer places" on orders for insert
  with check (auth.uid() = buyer and status = 'paid' and tracking is null and shipped_at is null and delivered_at is null);
-- no update/delete policies: status changes only through the functions below
revoke all on orders from anon, authenticated;
grant select, insert on orders to authenticated;

-- seller: mark as shipped with a tracking number
create or replace function order_ship(oid bigint, track text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if coalesce(length(trim(track)),0) not between 4 and 40 then raise exception 'Enter a tracking number'; end if;
  update orders set status = 'shipped', tracking = trim(track), shipped_at = now()
   where id = oid and seller = auth.uid() and status in ('paid','shipped');
  if not found then raise exception 'Order not found'; end if;
end $$;

-- buyer: mark as received
create or replace function order_received(oid bigint) returns void
language plpgsql security definer set search_path = public as $$
begin
  update orders set status = 'delivered', delivered_at = now()
   where id = oid and buyer = auth.uid() and status = 'shipped';
  if not found then raise exception 'Order not found'; end if;
end $$;
revoke all on function order_ship(bigint,text) from public, anon;
revoke all on function order_received(bigint) from public, anon;
grant execute on function order_ship(bigint,text) to authenticated;
grant execute on function order_received(bigint) to authenticated;

-- when an order is placed, its listings are marked sold
create or replace function orders_mark_sold() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update listings set data = data || '{"sold":true}'::jsonb
   where seller = new.seller
     and id in (select (x->>'db')::bigint from jsonb_array_elements(new.items) x where x ? 'db');
  return new;
end $$;
drop trigger if exists orders_mark_sold on orders;
create trigger orders_mark_sold after insert on orders for each row execute function orders_mark_sold();

-- 12. Seller details and proof of ID (same as upgrade-sellers.sql)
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

-- Who may list items: anyone who has sent their details and wasn't rejected.
-- To make sellers wait for your approval first, change the list below to ('approved')
-- and set SV_WAIT to true in js/verify.js.
create or replace function can_sell() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from sellers where id = auth.uid() and status in ('pending','approved'))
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

-- 13. Reviews, seller ratings, reports and blocking (same as upgrade-trust.sql)
-- ---------- Reviews: one per order, only by the buyer, only after the parcel was received ----------
create table if not exists reviews (
  id bigint generated always as identity primary key,
  order_id bigint not null unique references orders on delete cascade,
  reviewer uuid not null references auth.users on delete cascade,
  seller uuid not null references auth.users on delete cascade,
  stars int not null check (stars between 1 and 5),
  body text check (char_length(body) <= 500),
  created_at timestamptz not null default now()
);
create index if not exists reviews_seller on reviews (seller, created_at desc);
alter table reviews enable row level security;
drop policy if exists "reviews read" on reviews;
create policy "reviews read" on reviews for select using (true);
revoke all on reviews from anon, authenticated;
grant select on reviews to anon, authenticated;   -- writing only through leave_review() below

create or replace function leave_review(oid bigint, n int, txt text) returns reviews
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); o orders; r reviews;
begin
  select * into o from orders where id = oid and buyer = me;
  if me is null or o.id is null then raise exception 'Order not found'; end if;
  if o.status <> 'delivered' then raise exception 'You can review an order after you receive it'; end if;
  if o.seller is null or o.seller = me then raise exception 'This order cannot be reviewed'; end if;
  insert into reviews (order_id, reviewer, seller, stars, body)
    values (oid, me, o.seller, n, nullif(trim(coalesce(txt, '')), ''))
  on conflict (order_id) do update set stars = excluded.stars, body = excluded.body
  returning * into r;
  return r;
end $$;
revoke all on function leave_review(bigint, int, text) from public, anon;
grant execute on function leave_review(bigint, int, text) to authenticated;

-- Rating, number of reviews and finished sales for some sellers (numbers only, nothing about the orders)
create or replace function seller_stats(uids uuid[])
returns table (seller uuid, rating numeric, reviews bigint, sales bigint)
language sql stable security definer set search_path = public as $$
  select x.uid,
    (select round(avg(v.stars), 1) from reviews v where v.seller = x.uid),
    (select count(*) from reviews v where v.seller = x.uid),
    (select count(*) from orders o where o.seller = x.uid and o.status = 'delivered')
  from (select distinct unnest(uids[1:200]) as uid) x
$$;
revoke all on function seller_stats(uuid[]) from public;
grant execute on function seller_stats(uuid[]) to anon, authenticated;

-- ---------- Reports: people can send them; only you can read them (in the dashboard) ----------
create table if not exists reports (
  id bigint generated always as identity primary key,
  reporter uuid references auth.users on delete set null,
  reported uuid references auth.users on delete set null,
  listing bigint references listings on delete set null,
  listing_title text,                                          -- kept even if the item is deleted
  reason text not null check (reason in ('fake','misleading','banned','scam','rude','other')),
  details text check (char_length(details) <= 500),
  status text not null default 'open' check (status in ('open','closed')),
  created_at timestamptz not null default now()
);
alter table reports enable row level security;                 -- no policies: nobody can read or write directly
revoke all on reports from anon, authenticated;

create or replace function send_report(lid bigint, uid uuid, why text, txt text) returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); l listings;
begin
  if me is null then raise exception 'not logged in'; end if;
  if lid is not null then
    select * into l from listings where id = lid;
    if l.id is null then raise exception 'Listing not found'; end if;
    uid := l.seller;
  end if;
  if uid is null or uid = me then raise exception 'You cannot report this'; end if;
  if (select count(*) from reports where reporter = me and created_at > now() - interval '1 day') >= 20 then
    raise exception 'Too many reports today'; end if;
  insert into reports (reporter, reported, listing, listing_title, reason, details)
    values (me, uid, l.id, l.title, why, nullif(trim(coalesce(txt, '')), ''));
end $$;
revoke all on function send_report(bigint, uuid, text, text) from public, anon;
grant execute on function send_report(bigint, uuid, text, text) to authenticated;

-- ---------- Blocking: the two people can't message, make offers or place new orders with each other ----------
create table if not exists blocks (
  blocker uuid not null default auth.uid() references auth.users on delete cascade,
  blocked uuid not null references auth.users on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker, blocked),
  check (blocker <> blocked)
);
alter table blocks enable row level security;
drop policy if exists "blocks own read" on blocks;
create policy "blocks own read" on blocks for select to authenticated using (blocker = auth.uid());
drop policy if exists "blocks own insert" on blocks;
create policy "blocks own insert" on blocks for insert to authenticated with check (blocker = auth.uid());
drop policy if exists "blocks own delete" on blocks;
create policy "blocks own delete" on blocks for delete to authenticated using (blocker = auth.uid());
revoke all on blocks from anon, authenticated;
grant select, insert, delete on blocks to authenticated;

-- offers also write a chat line, so stopping the line stops the offer too
create or replace function stop_blocked_message() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from offers o join blocks b
      on (b.blocker = o.buyer and b.blocked = o.seller) or (b.blocker = o.seller and b.blocked = o.buyer)
      where o.id = new.offer) then
    raise exception 'You can''t contact this member'; end if;
  return new;
end $$;
drop trigger if exists stop_blocked_message on messages;
create trigger stop_blocked_message before insert on messages for each row execute function stop_blocked_message();

create or replace function stop_blocked_order() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from blocks b
      where (b.blocker = new.buyer and b.blocked = new.seller) or (b.blocker = new.seller and b.blocked = new.buyer)) then
    raise exception 'You can''t contact this member'; end if;
  return new;
end $$;
drop trigger if exists stop_blocked_order on orders;
create trigger stop_blocked_order before insert on orders for each row execute function stop_blocked_order();

notify pgrst, 'reload schema';
