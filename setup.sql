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
-- orders are placed only through place_orders() in upgrade-safe-orders.sql (run it after this file)
drop policy if exists "orders: buyer places" on orders;
-- no update/delete policies: status changes only through the functions below
revoke all on orders from anon, authenticated;
grant select on orders to authenticated;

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

-- 14. Brands, brand requests and the team (same as upgrade-brands.sql)
-- "Levi's", "LEVIS" and "levis" count as the same brand: no case, spaces, punctuation or accents
create or replace function brand_key(s text) returns text
language sql immutable set search_path = public as $$
  select coalesce(
    nullif(regexp_replace(replace(regexp_replace(normalize(lower(s), NFD), '[\u0300-\u036f]', '', 'g'), 'ø', 'o'), '[^a-z0-9\u0e00-\u0e7f]', '', 'g'), ''),
    lower(trim(s)))
$$;

create table if not exists brands (
  id bigint generated always as identity primary key,
  name text not null check (char_length(name) between 1 and 40),
  key text not null unique,
  aliases text[] not null default '{}',        -- other spellings people type, e.g. {Levis,ลีวายส์}
  keys text[] not null default '{}',           -- filled in automatically
  added_at timestamptz not null default now()
);
create or replace function brands_keys() returns trigger
language plpgsql set search_path = public as $$
begin
  new.name := trim(new.name);
  new.key := brand_key(new.name);
  new.keys := array(select distinct brand_key(x) from unnest(array_append(new.aliases, new.name)) x);
  return new;
end $$;
drop trigger if exists brands_keys on brands;
create trigger brands_keys before insert or update on brands for each row execute function brands_keys();
alter table brands enable row level security;
drop policy if exists "brands read" on brands;
create policy "brands read" on brands for select using (true);
revoke all on brands from anon, authenticated;
grant select on brands to anon, authenticated;

-- the brand a typed name belongs to (null = not on the list)
create or replace function brand_find(s text) returns text
language sql stable set search_path = public as $$
  select name from brands where key = brand_key(s) or brand_key(s) = any(keys) order by (key = brand_key(s)) desc, id limit 1
$$;

-- ---------- Your team ----------
create table if not exists team (id uuid primary key references auth.users on delete cascade);
alter table team enable row level security;      -- no policies: only you can change it, in the dashboard
revoke all on team from anon, authenticated;
create or replace function is_team() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from team where id = auth.uid())
$$;
revoke all on function is_team() from public, anon;
grant execute on function is_team() to authenticated;

-- ---------- Brands sellers typed that aren't on the list ----------
create table if not exists brand_requests (
  id bigint generated always as identity primary key,
  name text not null,
  key text not null unique,
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  times int not null default 1,                -- how many listings used it
  listing bigint,                              -- the first one
  seller uuid references auth.users on delete set null,
  created_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewed_by uuid references auth.users on delete set null
);
alter table brand_requests enable row level security;   -- no policies: only through the functions below
revoke all on brand_requests from anon, authenticated;

-- When an item is listed or its brand is changed: use the list's spelling, or send the new name to your team
create or replace function listing_brand() returns trigger
language plpgsql security definer set search_path = public as $$
declare b text; f text;
begin
  if tg_op = 'UPDATE' and new.data->>'brand' is not distinct from old.data->>'brand' then return new; end if;
  b := left(trim(regexp_replace(coalesce(new.data->>'brand', ''), '\s+', ' ', 'g')), 40);
  if b in ('', '—') then
    new.data := new.data || jsonb_build_object('brand', '—'); return new; end if;
  f := brand_find(b);
  new.data := new.data || jsonb_build_object('brand', coalesce(f, b));
  if f is null then
    insert into brand_requests as r (name, key, listing, seller) values (b, brand_key(b), new.id, new.seller)
      on conflict (key) do update set times = r.times + 1;
  end if;
  return new;
end $$;
drop trigger if exists listing_brand on listings;
create trigger listing_brand before insert or update of data on listings for each row execute function listing_brand();

-- What's waiting (empty for anyone who isn't on the team)
create or replace function brand_queue()
returns table (id bigint, name text, times int, created_at timestamptz, listing bigint, listing_title text, seller uuid)
language sql stable security definer set search_path = public as $$
  select r.id, r.name, r.times, r.created_at, l.id, l.title, r.seller
  from brand_requests r left join listings l on l.id = r.listing
  where r.status = 'pending' and is_team() order by r.times desc, r.id
$$;
revoke all on function brand_queue() from public, anon;
grant execute on function brand_queue() to authenticated;

-- Approve (final = the correct spelling; if that's a brand already on the list, the typed name becomes
-- another spelling of it) or reject (the item stays up, but the name isn't added)
create or replace function brand_review(rid bigint, ok boolean, final text default null) returns text
language plpgsql security definer set search_path = public as $$
declare r brand_requests; f text; n text := trim(coalesce(final, ''));
begin
  if not is_team() then raise exception 'Only the Relo team can do this'; end if;
  select * into r from brand_requests where id = rid and status = 'pending' for update;
  if r.id is null then raise exception 'Already checked'; end if;
  if ok then
    if n = '' then n := r.name; end if;
    if char_length(n) > 40 then raise exception 'That name is too long'; end if;
    f := brand_find(n);
    if f is null then insert into brands (name) values (n) returning name into f; end if;
    if brand_find(r.name) is null then update brands set aliases = array_append(aliases, r.name) where name = f; end if;
    update listings set data = data || jsonb_build_object('brand', f) where brand_key(data->>'brand') = r.key;
  end if;
  update brand_requests set status = case when ok then 'approved' else 'rejected' end, reviewed_at = now(), reviewed_by = auth.uid() where id = rid;
  return f;
end $$;
revoke all on function brand_review(bigint, boolean, text) from public, anon;
grant execute on function brand_review(bigint, boolean, text) to authenticated;

-- ---------- The list: 1353 brands ----------
insert into brands (name, aliases) values
('Nike',array['ไนกี้']),('Adidas',array['อาดิดาส']),('Adidas Originals','{}'),('Adidas by Stella McCartney','{}'),
('Yeezy',array['Adidas Yeezy']),('Air Jordan',array['Jordan','จอร์แดน']),('Puma',array['พูม่า']),
('Reebok',array['รีบอค']),('New Balance',array['นิวบาลานซ์','NB']),('Converse',array['คอนเวิร์ส']),
('Vans',array['แวนส์']),('ASICS',array['เอสิคส์']),
('Onitsuka Tiger',array['โอนิซึกะ','โอนิซึกะ ไทเกอร์']),('Fila',array['ฟิล่า']),
('Under Armour',array['อันเดอร์ อาร์เมอร์','UA']),('Skechers',array['สเก็ตเชอร์ส']),
('Crocs',array['คร็อคส์']),('Hoka',array['Hoka One One']),('On',array['On Running']),('Salomon','{}'),('Saucony','{}'),('Brooks','{}'),
('Mizuno',array['มิซูโน่']),('Yonex','{}'),('Umbro','{}'),('Kappa','{}'),('Robe di Kappa','{}'),('Lotto','{}'),('Diadora','{}'),
('Le Coq Sportif','{}'),('Hummel','{}'),('Joma','{}'),('Kelme','{}'),('Macron','{}'),('Erreà','{}'),('Ellesse','{}'),
('Champion',array['แชมเปี้ยน']),('Russell Athletic','{}'),('Starter','{}'),('Li-Ning','{}'),('Anta','{}'),('Peak','{}'),
('361 Degrees','{}'),('Xtep','{}'),('Warrior','{}'),('Feiyue','{}'),('Gymshark','{}'),('Lululemon',array['ลูลูเลมอน']),
('Alo Yoga',array['Alo']),('Vuori','{}'),('Outdoor Voices','{}'),('Girlfriend Collective','{}'),('Sweaty Betty','{}'),('Fabletics','{}'),('2XU','{}'),
('Speedo','{}'),('Arena','{}'),('TYR','{}'),('Head','{}'),('Wilson','{}'),('Babolat','{}'),('Prince','{}'),('Slazenger','{}'),('Admiral','{}'),
('Canterbury','{}'),('Gilbert','{}'),('Everlast','{}'),('Venum','{}'),('Fairtex','{}'),('Twins Special','{}'),('Top King','{}'),('Spalding','{}'),
('AND1','{}'),('K-Swiss','{}'),('Keds','{}'),('Superga','{}'),('Karhu','{}'),('Autry','{}'),('Veja','{}'),('Etonic','{}'),('Pony','{}'),
('LA Gear','{}'),('British Knights','{}'),('KangaRoos','{}'),('Avia','{}'),('Ryka','{}'),('Altra','{}'),('Inov-8','{}'),('Topo Athletic','{}'),
('Merrell','{}'),('Keen','{}'),('Teva','{}'),('Chaco','{}'),('Vibram','{}'),('Vivobarefoot','{}'),('Uniqlo',array['ยูนิโคล่']),
('GU',array['จียู']),('H&M',array['เอชแอนด์เอ็ม','HM']),('Zara',array['ซาร่า']),
('Mango',array['แมงโก้']),('Pull&Bear','{}'),('Bershka','{}'),('Stradivarius','{}'),('Massimo Dutti','{}'),('Oysho','{}'),('Lefties','{}'),
('Muji',array['มูจิ']),('Gap',array['แก๊ป']),('Old Navy','{}'),('Banana Republic','{}'),('Forever 21','{}'),
('Shein',array['ชีอิน']),('Romwe','{}'),('Cider','{}'),('ASOS','{}'),('Boohoo','{}'),('PrettyLittleThing','{}'),('Missguided','{}'),
('Nasty Gal','{}'),('Topshop','{}'),('Topman','{}'),('Miss Selfridge','{}'),('New Look','{}'),('River Island','{}'),('Primark','{}'),('Next','{}'),
('Marks & Spencer',array['M&S']),('Monki','{}'),('Weekday','{}'),('COS','{}'),('Arket','{}'),('& Other Stories','{}'),('Cheap Monday','{}'),
('Cotton On',array['คอตตอน ออน']),('Factorie','{}'),('Supré','{}'),('Reserved','{}'),('Sinsay','{}'),('Mohito','{}'),('House','{}'),
('C&A','{}'),('Kiabi','{}'),('Pimkie','{}'),('Promod','{}'),('Tally Weijl','{}'),('Desigual','{}'),('Springfield','{}'),('Women''secret','{}'),
('Parfois','{}'),('Bimba y Lola','{}'),('Uterqüe','{}'),('Sfera','{}'),('LC Waikiki','{}'),('DeFacto','{}'),('Koton','{}'),('Colin''s','{}'),
('Mavi','{}'),('s.Oliver','{}'),('Tom Tailor','{}'),('Esprit','{}'),('Jack & Jones','{}'),('Vero Moda','{}'),('Only','{}'),('Only & Sons','{}'),
('Pieces','{}'),('Name It','{}'),('Lindex','{}'),('KappAhl','{}'),('Gina Tricot','{}'),('Bik Bok','{}'),('NA-KD','{}'),('Giordano','{}'),
('Bossini','{}'),('Baleno','{}'),('G2000','{}'),('Padini','{}'),('Vincci','{}'),('Urban Revivo','{}'),('Bosideng','{}'),('Penshoppe','{}'),
('Bench','{}'),('Oxygen','{}'),('Hollister','{}'),('Abercrombie & Fitch',array['A&F']),('American Eagle',array['American Eagle Outfitters']),
('Aerie','{}'),('Aéropostale','{}'),('American Apparel','{}'),('Los Angeles Apparel','{}'),('Brandy Melville','{}'),('Urban Outfitters','{}'),
('BDG','{}'),('Free People','{}'),('Anthropologie','{}'),('Madewell','{}'),('J.Crew','{}'),('Everlane','{}'),('Reformation','{}'),('Aritzia','{}'),
('Wilfred','{}'),('Babaton','{}'),('TNA','{}'),('Garage','{}'),('Dynamite','{}'),('PacSun','{}'),('Zumiez','{}'),('Hot Topic','{}'),('Torrid','{}'),
('Lane Bryant','{}'),('Express','{}'),('Bebe','{}'),('Guess',array['เกส']),('Charlotte Russe','{}'),('Wet Seal','{}'),('Rue 21','{}'),
('Fashion Nova','{}'),('Buckle','{}'),('Eddie Bauer','{}'),('Lands'' End','{}'),('L.L.Bean','{}'),('Talbots','{}'),('Ann Taylor','{}'),('Loft','{}'),
('Chico''s','{}'),('White House Black Market','{}'),('Target','{}'),('George','{}'),('F&F','{}'),('Papaya','{}'),('Atmosphere','{}'),('Peacocks','{}'),
('Matalan','{}'),('Joules','{}'),('FatFace','{}'),('White Stuff','{}'),('Seasalt','{}'),('Boden','{}'),('Oasis','{}'),('Warehouse','{}'),('Coast','{}'),
('Wallis','{}'),('Dorothy Perkins','{}'),('Whistles','{}'),('Reiss','{}'),('AllSaints','{}'),('Karen Millen','{}'),('Phase Eight','{}'),('Hobbs','{}'),
('Jigsaw','{}'),('Monsoon','{}'),('Accessorize','{}'),('Superdry','{}'),('Jack Wills','{}'),
('Levi’s',array['Levis','ลีวายส์','Levi Strauss']),('Lee',array['ลี']),('Lee Cooper','{}'),
('Wrangler',array['แรงเลอร์']),('Dickies',array['ดิกกี้']),('Carhartt',array['คาร์ฮาร์ท']),
('Carhartt WIP','{}'),('Ben Davis','{}'),('Red Kap','{}'),('Key','{}'),('Big Mac','{}'),('Rustler','{}'),('Edwin','{}'),('Evisu','{}'),
('Nudie Jeans','{}'),('G-Star Raw',array['G-Star']),('Diesel',array['ดีเซล']),('Replay','{}'),('Pepe Jeans','{}'),('True Religion','{}'),
('7 For All Mankind','{}'),('Citizens of Humanity','{}'),('AG Jeans','{}'),('J Brand','{}'),('Paige','{}'),('Frame','{}'),('Mother','{}'),
('Agolde','{}'),('Hudson Jeans','{}'),('Lucky Brand','{}'),('Rock & Republic','{}'),('Miss Sixty','{}'),('Miss Me','{}'),('Rock Revival','{}'),
('Jordache','{}'),('Gloria Vanderbilt','{}'),('Calvin Klein',array['คาลวิน ไคลน์','CK']),('Calvin Klein Jeans','{}'),
('Tommy Hilfiger',array['ทอมมี่ ฮิลฟิเกอร์']),('Tommy Jeans','{}'),
('Ralph Lauren',array['ราล์ฟ ลอเรน']),('Polo Ralph Lauren',array['โปโล']),('Lauren Ralph Lauren','{}'),
('RRL',array['Double RL']),('Polo Sport','{}'),('Denim & Supply','{}'),('Chaps','{}'),('Nautica','{}'),('Gant','{}'),
('Lacoste',array['ลาคอสท์']),('Fred Perry','{}'),('Ben Sherman','{}'),('Lyle & Scott','{}'),('Original Penguin','{}'),
('Brooks Brothers','{}'),('Barbour','{}'),('Belstaff','{}'),('Schott NYC',array['Schott']),('Avirex','{}'),('Alpha Industries','{}'),
('Harley-Davidson',array['ฮาร์ลีย์']),('Pendleton','{}'),('Woolrich','{}'),('Filson','{}'),('Red Wing',array['เรดวิง']),
('Timberland',array['ทิมเบอร์แลนด์']),('Caterpillar',array['CAT']),('Wolverine','{}'),
('Dr. Martens',array['ดอกเตอร์มาร์ติน','Doc Martens','ด็อกมาร์ติน']),('Solovair','{}'),
('Grinders','{}'),('Clarks','{}'),('Birkenstock',array['เบอร์เคนสต็อก']),('Sebago','{}'),('Sperry','{}'),('Rockport','{}'),
('Cole Haan','{}'),('Florsheim','{}'),('Allen Edmonds','{}'),('Bass',array['G.H. Bass']),('Hush Puppies','{}'),('Ecco','{}'),('Geox','{}'),
('Camper','{}'),('Mephisto','{}'),('UGG','{}'),('Toms','{}'),('Havaianas','{}'),('Ipanema','{}'),('Melissa','{}'),('Fitflop','{}'),('Scholl','{}'),
('Steve Madden','{}'),('Aldo','{}'),('Nine West','{}'),('Charles & Keith',array['ชาร์ล แอนด์ คีธ']),('Pedro','{}'),
('Jeffrey Campbell','{}'),('Sam Edelman','{}'),('Naturalizer','{}'),('Kickers','{}'),('Buffalo','{}'),('Demonia','{}'),('T.U.K.','{}'),
('Moon Boot','{}'),('Hunter','{}'),('Bata',array['บาจา']),('Church''s','{}'),('Crockett & Jones','{}'),('John Lobb','{}'),('Edward Green','{}'),
('Tricker''s','{}'),('Loake','{}'),('Grenson','{}'),('J.M. Weston','{}'),('Paraboot','{}'),('Common Projects','{}'),('Axel Arigato','{}'),
('Gucci',array['กุชชี่']),('Louis Vuitton',array['หลุยส์ วิตตอง','LV','หลุยส์']),
('Chanel',array['ชาแนล']),('Dior',array['Christian Dior','ดิออร์']),('Hermès',array['แอร์เมส']),
('Prada',array['ปราด้า']),('Miu Miu',array['มิวมิว']),('Balenciaga',array['บาเลนเซียก้า']),
('Saint Laurent',array['YSL','Yves Saint Laurent','อีฟ แซงต์ โลรองต์']),('Celine',array['เซลีน']),
('Loewe',array['โลเอเว่']),('Fendi',array['เฟนดิ']),('Burberry',array['เบอร์เบอรี่']),
('Burberry Blue Label','{}'),('Burberry Black Label','{}'),('Givenchy',array['จิวองชี่']),
('Versace',array['เวอร์ซาเช่']),('Versace Jeans Couture','{}'),('Versus Versace','{}'),('Dolce & Gabbana',array['D&G']),
('Bottega Veneta','{}'),('Valentino','{}'),('Red Valentino','{}'),('Moschino','{}'),('Love Moschino','{}'),('Armani',array['Giorgio Armani']),
('Emporio Armani','{}'),('Armani Exchange',array['AX']),('Armani Jeans','{}'),('Ferragamo',array['Salvatore Ferragamo']),
('Zegna',array['Ermenegildo Zegna']),('Tom Ford','{}'),('Alexander McQueen',array['McQueen']),('McQ','{}'),('Stella McCartney','{}'),
('Vivienne Westwood',array['วิเวียน เวสต์วูด']),('Paul Smith','{}'),('Mulberry','{}'),('Jimmy Choo','{}'),
('Manolo Blahnik','{}'),('Christian Louboutin',array['Louboutin']),('Roger Vivier','{}'),('Sergio Rossi','{}'),('Gianvito Rossi','{}'),
('Giuseppe Zanotti','{}'),('Aquazzura','{}'),('René Caovilla','{}'),('Tod''s','{}'),('Hogan','{}'),('Bally','{}'),
('Longchamp',array['ลองฌอมป์']),('Goyard','{}'),('Delvaux','{}'),('MCM','{}'),('Furla','{}'),('Coach',array['โค้ช']),
('Kate Spade',array['เคท สเปด']),('Michael Kors',array['ไมเคิล คอร์','MK']),
('Tory Burch',array['ทอรี่ เบิร์ช']),('Marc Jacobs','{}'),('Marc by Marc Jacobs','{}'),('Rebecca Minkoff','{}'),
('Dooney & Bourke','{}'),('Fossil','{}'),('Vera Bradley','{}'),('Radley','{}'),('Cath Kidston','{}'),('Kipling','{}'),('LeSportsac','{}'),
('Herschel',array['Herschel Supply Co.']),('Fjällräven',array['Fjallraven','Kanken']),('Anello','{}'),('Samsonite','{}'),('Tumi','{}'),
('Rimowa','{}'),('Eastpak','{}'),('JanSport','{}'),('Freitag','{}'),('Longines','{}'),('Marni','{}'),('Missoni','{}'),('Etro','{}'),('Max Mara','{}'),
('Weekend Max Mara','{}'),('Sportmax','{}'),('Marina Rinaldi','{}'),('Jil Sander','{}'),('Helmut Lang','{}'),
('Maison Margiela',array['Margiela','MM6']),('MM6 Maison Margiela','{}'),('Ann Demeulemeester','{}'),('Dries Van Noten','{}'),('Raf Simons','{}'),
('Rick Owens','{}'),('DRKSHDW','{}'),('Haider Ackermann','{}'),('Lemaire','{}'),('The Row','{}'),('Khaite','{}'),('Toteme','{}'),('Acne Studios','{}'),
('A.P.C.',array['APC']),('Ami Paris',array['AMI']),('Isabel Marant','{}'),('Isabel Marant Étoile','{}'),('Sandro','{}'),('Maje','{}'),
('Claudie Pierlot','{}'),('The Kooples','{}'),('Zadig & Voltaire','{}'),('Ba&sh','{}'),('Sézane','{}'),('Rouje','{}'),('Agnès b.',array['Agnes b']),
('Kenzo','{}'),('Issey Miyake','{}'),('Pleats Please Issey Miyake',array['Pleats Please']),('Bao Bao Issey Miyake',array['Bao Bao']),
('Homme Plissé Issey Miyake','{}'),('Yohji Yamamoto','{}'),('Y''s','{}'),('Y-3','{}'),('Comme des Garçons',array['CDG']),
('Comme des Garçons Play',array['CDG Play']),('Junya Watanabe','{}'),('Undercover','{}'),('Sacai','{}'),('Lanvin','{}'),('Lanvin en Bleu','{}'),
('Lanvin Collection','{}'),('Balmain','{}'),('Chloé','{}'),('See by Chloé','{}'),('Nina Ricci','{}'),('Rochas','{}'),('Schiaparelli','{}'),
('Mugler','{}'),('Jean Paul Gaultier',array['JPG']),('Courrèges','{}'),('Coperni','{}'),('Jacquemus','{}'),('Patou','{}'),('Marine Serre','{}'),
('Carven','{}'),('Cacharel','{}'),('Sonia Rykiel','{}'),('Lolita Lempicka','{}'),('Ganni','{}'),('Stine Goya','{}'),('Cecilie Bahnsen','{}'),
('Rotate','{}'),('Proenza Schouler','{}'),('Alexander Wang','{}'),('Rag & Bone','{}'),('Theory','{}'),('Vince','{}'),
('Diane von Furstenberg',array['DVF']),('Carolina Herrera','{}'),('Oscar de la Renta','{}'),('Rodarte','{}'),('Altuzarra','{}'),('Ulla Johnson','{}'),
('Zimmermann','{}'),('Alice McCall','{}'),('Self-Portrait','{}'),('Rixo','{}'),('Erdem','{}'),('Simone Rocha','{}'),('Molly Goddard','{}'),
('JW Anderson','{}'),('Christopher Kane','{}'),('Roksanda','{}'),('Victoria Beckham','{}'),('Temperley London','{}'),('Alice + Olivia','{}'),
('Hervé Léger','{}'),('BCBG Max Azria',array['BCBG']),('Badgley Mischka','{}'),('Vera Wang','{}'),('Betsey Johnson','{}'),('Anna Sui','{}'),
('Karl Lagerfeld','{}'),('DKNY','{}'),('Donna Karan','{}'),('Juicy Couture','{}'),('Von Dutch','{}'),('Ed Hardy','{}'),('Baby Phat','{}'),
('Rocawear','{}'),('Sean John','{}'),('FUBU','{}'),('Ecko Unltd.',array['Marc Ecko']),('Akademiks','{}'),('Enyce','{}'),('Pelle Pelle','{}'),
('Karl Kani','{}'),('Cross Colours','{}'),('Southpole','{}'),('Coogi','{}'),('Phat Farm','{}'),('G-Unit','{}'),('Apple Bottoms','{}'),
('Affliction','{}'),('Pinko','{}'),('Liu Jo','{}'),('Twinset','{}'),('Patrizia Pepe','{}'),('Elisabetta Franchi','{}'),('Blumarine','{}'),
('Roberto Cavalli','{}'),('Just Cavalli','{}'),('Philipp Plein','{}'),('Dsquared2','{}'),('Iceberg','{}'),('Trussardi','{}'),('Fiorucci','{}'),
('Gianfranco Ferré','{}'),('Krizia','{}'),('Loro Piana','{}'),('Brunello Cucinelli','{}'),('Kiton','{}'),('Canali','{}'),('Corneliani','{}'),
('Boggi Milano','{}'),('Lardini','{}'),('Isaia','{}'),('Berluti','{}'),('Alfred Dunhill',array['Dunhill']),('Hugo Boss',array['Boss']),('Joop!','{}'),
('Bogner','{}'),('Strellson','{}'),('Aigner','{}'),('Escada','{}'),('Aquascutum','{}'),('Daks','{}'),('Hackett','{}'),('Turnbull & Asser','{}'),
('Charles Tyrwhitt','{}'),('Thomas Pink','{}'),('T.M.Lewin','{}'),('Hawes & Curtis','{}'),('Suitsupply','{}'),('Bonobos','{}'),('Ted Baker','{}'),
('French Connection',array['FCUK']),('Kurt Geiger','{}'),('Supreme',array['ซูพรีม']),('Stüssy',array['Stussy','สตุซซี่']),
('A Bathing Ape',array['BAPE','เบป']),('Off-White','{}'),('Palace','{}'),('Fear of God','{}'),
('Essentials',array['Fear of God Essentials','Fog Essentials']),('Kith','{}'),('Aimé Leon Dore',array['ALD']),('Noah','{}'),('Awake NY','{}'),
('Anti Social Social Club',array['ASSC']),('Vlone','{}'),('Chrome Hearts','{}'),('Gallery Dept.','{}'),('Rhude','{}'),('Amiri','{}'),
('Palm Angels','{}'),('Heron Preston','{}'),('Vetements','{}'),('A-Cold-Wall*','{}'),('Represent','{}'),('Corteiz','{}'),('Trapstar','{}'),
('Broken Planet','{}'),('Hellstar','{}'),('Sp5der','{}'),('Denim Tears','{}'),('Eric Emanuel','{}'),('Golf Wang','{}'),('Golf le Fleur','{}'),
('Brain Dead','{}'),('Online Ceramics','{}'),('Cactus Plant Flea Market','{}'),('Human Made','{}'),('Billionaire Boys Club','{}'),('Ice Cream','{}'),
('Girls Don''t Cry','{}'),('Wasted Youth','{}'),('Neighborhood','{}'),('WTAPS','{}'),('Mastermind Japan','{}'),('Fragment Design','{}'),('visvim','{}'),
('Kapital','{}'),('Needles','{}'),('Engineered Garments','{}'),('Nanamica','{}'),('The North Face Purple Label','{}'),('Beams','{}'),
('Beams Plus','{}'),('United Arrows','{}'),('Journal Standard','{}'),('Urban Research','{}'),('Ships','{}'),('Nepenthes','{}'),
('Porter',array['Yoshida Porter','Porter Yoshida']),('Head Porter','{}'),('X-Large','{}'),('X-Girl','{}'),('Hysteric Glamour','{}'),
('Number (N)ine','{}'),('Roar','{}'),('Studio D''Artisan','{}'),('The Flat Head','{}'),('Iron Heart','{}'),('Samurai Jeans','{}'),('Momotaro','{}'),
('Full Count','{}'),('Warehouse & Co.','{}'),('Buzz Rickson''s','{}'),('The Real McCoy''s','{}'),('Sugar Cane','{}'),('Toyo Enterprise','{}'),
('Tailor Toyo','{}'),('Orslow','{}'),('Auralee','{}'),('Snow Peak','{}'),('And Wander','{}'),('Goldwin','{}'),('Descente','{}'),
('Le Coq Sportif Golf','{}'),('Obey','{}'),('Huf','{}'),('Thrasher','{}'),('Santa Cruz','{}'),('Spitfire','{}'),('Element','{}'),
('DC Shoes',array['DC']),('Etnies','{}'),('Emerica','{}'),('éS','{}'),('Lakai','{}'),('Osiris','{}'),('DVS','{}'),('Globe','{}'),('Circa','{}'),
('Fallen','{}'),('Volcom','{}'),('Quiksilver','{}'),('Roxy','{}'),('Billabong','{}'),('Rip Curl','{}'),('Hurley','{}'),('O''Neill','{}'),('RVCA','{}'),
('Reef','{}'),('Body Glove','{}'),('Ocean Pacific',array['OP']),('Town & Country','{}'),('Gotcha','{}'),('Dogtown','{}'),('Powell Peralta','{}'),
('Baker','{}'),('Zero','{}'),('Toy Machine','{}'),('Alien Workshop','{}'),('Girl','{}'),('Chocolate','{}'),('Diamond Supply Co.','{}'),
('The Hundreds','{}'),('10.Deep','{}'),('LRG','{}'),('Undefeated','{}'),('Mishka','{}'),('Crooks & Castles','{}'),('Married to the Mob','{}'),
('MadeMe','{}'),('Ripndip','{}'),('Tokidoki','{}'),('Paul Frank','{}'),('Polar Skate Co.','{}'),('Butter Goods','{}'),('Dime','{}'),('Pleasures','{}'),
('Market',array['Chinatown Market']),('Carrots','{}'),('Bodega','{}'),('Patta','{}'),('Daily Paper','{}'),('Filling Pieces','{}'),
('Stone Island',array['สโตนไอแลนด์']),('C.P. Company','{}'),('Ma.Strum','{}'),('Moncler','{}'),('Canada Goose','{}'),
('Moose Knuckles','{}'),('Mackage','{}'),('Parajumpers','{}'),('Napapijri','{}'),('Ader Error','{}'),('Gentle Monster','{}'),('thisisneverthat','{}'),
('Covernat','{}'),('Mahagrid','{}'),('Mardi Mercredi','{}'),('Marithé + François Girbaud',array['Marithe Francois Girbaud']),('Kirsh','{}'),
('Emis','{}'),('Matin Kim','{}'),('Rest & Recreation','{}'),('Stand Oil','{}'),('Osoi','{}'),('Low Classic','{}'),('Andersson Bell','{}'),
('Wooyoungmi','{}'),('Juun.J','{}'),('System','{}'),('SPAO','{}'),('8seconds','{}'),('Mixxo','{}'),('MLB',array['MLB Korea']),
('Discovery Expedition','{}'),('Nerdy','{}'),('Stylenanda','{}'),('3CE','{}'),('Chuu','{}'),('Acmé de la Vie',array['ADLV']),
('5252 by O!Oi',array['O!Oi']),('Lucky Chouette','{}'),('Bean Pole','{}'),('Hazzys','{}'),('New Era','{}'),('''47',array['47 Brand']),
('Mitchell & Ness','{}'),('Fanatics','{}'),('Kangol','{}'),('Cap Sac','{}'),('Goorin Bros.','{}'),
('The North Face',array['เดอะ นอร์ธ เฟซ','TNF']),('Patagonia',array['พาทาโกเนีย']),
('Columbia',array['โคลัมเบีย']),('Arc''teryx',array['อาร์คเทอริกซ์']),('Marmot','{}'),('Mammut','{}'),
('Mountain Hardwear','{}'),('Black Diamond','{}'),('Helly Hansen','{}'),('Jack Wolfskin','{}'),('Haglöfs','{}'),('Norrøna','{}'),('Bergans','{}'),
('Klättermusen','{}'),('Peak Performance','{}'),('Rab','{}'),('Berghaus','{}'),('Karrimor','{}'),('Millet','{}'),('Lafuma','{}'),('Aigle','{}'),
('K-Way','{}'),('Fusalp','{}'),('Rossignol','{}'),('Spyder','{}'),('Burton','{}'),('Outdoor Research','{}'),('Cotopaxi','{}'),('Kathmandu','{}'),
('Macpac','{}'),('Icebreaker','{}'),('Smartwool','{}'),('prAna','{}'),('Royal Robbins','{}'),('Eagle Creek','{}'),('Osprey','{}'),('Gregory','{}'),
('Deuter','{}'),('Quechua','{}'),('Decathlon',array['ดีแคทลอน']),('Kalenji','{}'),('Domyos','{}'),('Naturehike','{}'),('Kailas','{}'),
('Montbell','{}'),('Foxfire','{}'),('Coleman','{}'),('Gramicci','{}'),('Penfield','{}'),('Topo Designs','{}'),
('Oakley',array['โอ๊คเลย์']),('Ray-Ban',array['เรย์แบน']),('Persol','{}'),('Oliver Peoples','{}'),('Maui Jim','{}'),
('Fox Racing','{}'),('Alpinestars','{}'),('Dainese','{}'),('Rapha','{}'),('Castelli','{}'),('Pearl Izumi','{}'),('Assos','{}'),('Titleist','{}'),
('FootJoy','{}'),('TaylorMade','{}'),('Callaway','{}'),('PXG','{}'),('Malbon Golf','{}'),('J.Lindeberg','{}'),('5.11 Tactical','{}'),('Rothco','{}'),
('Propper','{}'),('Victoria’s Secret',array['Victorias Secret','วิคตอเรีย ซีเคร็ท']),
('Pink',array['Victoria''s Secret Pink']),('Triumph',array['ไทรอัมพ์']),('Wacoal',array['วาโก้']),
('Sabina',array['ซาบีน่า']),('Jockey','{}'),('Hanes','{}'),('Fruit of the Loom','{}'),('Gildan','{}'),('Bonds','{}'),('Skims','{}'),
('Savage X Fenty','{}'),('Fenty','{}'),('Spanx','{}'),('Intimissimi','{}'),('Calzedonia','{}'),('Tezenis','{}'),('La Perla','{}'),
('Agent Provocateur','{}'),('Ann Summers','{}'),('Hunkemöller','{}'),('Chantelle','{}'),('Maidenform','{}'),('Bali','{}'),('Björn Borg','{}'),
('Andrew Christian','{}'),('2(X)ist','{}'),('Tommy John','{}'),('Parade','{}'),('Peter Alexander','{}'),('Gelato Pique','{}'),
('Swarovski',array['สวารอฟสกี้']),('Pandora',array['แพนดอร่า']),('Tiffany & Co.',array['ทิฟฟานี่']),
('Cartier',array['คาร์เทียร์']),('Bulgari',array['Bvlgari']),('Van Cleef & Arpels','{}'),('Mikimoto','{}'),('Agatha Paris','{}'),
('Casio','{}'),('G-Shock',array['จีช็อค']),('Baby-G','{}'),('Swatch','{}'),('Seiko','{}'),('Citizen','{}'),('Daniel Wellington','{}'),
('Skagen','{}'),('Timex','{}'),('Maison Kitsuné','{}'),('Drôle de Monsieur','{}'),('Casablanca','{}'),('Bode','{}'),('Story mfg.','{}'),
('Our Legacy','{}'),('Sunflower','{}'),('Norse Projects','{}'),('Wood Wood','{}'),('Samsøe Samsøe','{}'),('Filippa K','{}'),('Tiger of Sweden','{}'),
('Odd Molly','{}'),('Gudrun Sjödén','{}'),('Marimekko','{}'),('Ivana Helsinki','{}'),('Baum und Pferdgarten','{}'),('By Malene Birger','{}'),
('Day Birger et Mikkelsen','{}'),('Gestuz','{}'),('Envii','{}'),('Weekend Offender','{}'),('Scotch & Soda','{}'),('Denham','{}'),('Mexx','{}'),
('Vanilia','{}'),('Gerry Weber','{}'),('Marc O''Polo','{}'),('Marc Cain','{}'),('Closed','{}'),('Drykorn','{}'),('Armedangels','{}'),
('Adidas NEO','{}'),('Hollywood Ranch Market','{}'),('Lowrys Farm','{}'),('Global Work','{}'),('Niko and...','{}'),('Earth Music & Ecology','{}'),
('Snidel','{}'),('Fray I.D','{}'),('Cecil McBee','{}'),('Liz Lisa','{}'),('MA*RS','{}'),('Ank Rouge','{}'),('Dolly Wink','{}'),
('Baby, the Stars Shine Bright',array['BTSSB']),('Angelic Pretty','{}'),('Metamorphose','{}'),('Moi-même-Moitié','{}'),('Innocent World','{}'),
('Putumayo','{}'),('Algonquins','{}'),('h.NAOTO','{}'),('Sex Pot Revenge','{}'),('Listen Flavor','{}'),('WEGO','{}'),('Spinns','{}'),('Right-on','{}'),
('Shimamura','{}'),('Honeys','{}'),('Axes Femme','{}'),('Samansa Mos2','{}'),('Studio Clip','{}'),('Titicaca','{}'),('Tsumori Chisato','{}'),
('Zucca','{}'),('Mercibeaucoup','{}'),('Frapbois','{}'),('Ne-net','{}'),('Jurgen Lehl','{}'),('Mina Perhonen','{}'),('Pink House','{}'),
('Ingeborg','{}'),('Vivienne Tam','{}'),('Shanghai Tang','{}'),('Shiatzy Chen','{}'),('Izzue','{}'),('5cm','{}'),('b+ab','{}'),(':CHOCOOLATE','{}'),
('Bonia','{}'),('Carlo Rino','{}'),('Sembonia','{}'),('Love, Bonito','{}'),('The Editor''s Market','{}'),('Zalora','{}'),('Pazzo','{}'),('Lativ','{}'),
('Net','{}'),('Dirty Coins','{}'),('SWE','{}'),('Degrey','{}'),('Teelab','{}'),('Hades','{}'),('Bad Habits','{}'),('Rebel Athletic','{}'),
('Lonsdale','{}'),('Tapout','{}'),('Bad Boy','{}'),('No Fear','{}'),('Christian Audigier','{}'),('English Laundry','{}'),('Robert Graham','{}'),
('Tommy Bahama','{}'),('Reyn Spooner','{}'),('Kahala','{}'),('Cooke Street','{}'),('Jams World','{}'),('Hilo Hattie','{}'),('Perry Ellis','{}'),
('Izod','{}'),('Arrow',array['แอร์โรว์']),('Van Heusen','{}'),('Dockers',array['ด็อกเกอร์ส']),('Haggar','{}'),
('Savane','{}'),('Pierre Cardin','{}'),('Cerruti 1881','{}'),('Daniel Hechter','{}'),('Façonnable','{}'),
('Guy Laroche',array['กี ลาโรช']),('Jacques Esterel','{}'),('Paul & Shark','{}'),('Harmont & Blaine','{}'),('La Martina','{}'),
('U.S. Polo Assn.','{}'),('Beverly Hills Polo Club','{}'),('Santa Barbara Polo','{}'),('Crocodile',array['ตราจระเข้']),
('Sergio Tacchini','{}'),('Australian','{}'),('Benetton',array['United Colors of Benetton','เบเนตอง']),('Sisley','{}'),('Stefanel','{}'),
('Naf Naf','{}'),('Morgan','{}'),('Kookaï','{}'),('Etam','{}'),('Camaïeu','{}'),('Jennyfer','{}'),('Comptoir des Cotonniers','{}'),
('Princesse Tam Tam','{}'),('Petit Bateau','{}'),('Saint James','{}'),('Armor Lux','{}'),('Vilebrequin','{}'),('Eres','{}'),('Custo Barcelona','{}'),
('Adolfo Dominguez','{}'),('Purificación García','{}'),('Tous','{}'),('Pepa Loves','{}'),('Hoss Intropia','{}'),('Sass & Bide','{}'),
('Bec + Bridge','{}'),('Dion Lee','{}'),('Camilla','{}'),('Spell','{}'),('Sportsgirl','{}'),('Witchery','{}'),('Country Road','{}'),
('Seed Heritage','{}'),('Forever New','{}'),('Glassons','{}'),('Dangerfield','{}'),('Rusty','{}'),('Mambo','{}'),('Rhythm','{}'),('Thrills','{}'),
('Assembly Label','{}'),('Bassike','{}'),('Rodd & Gunn','{}'),('R.M. Williams','{}'),('Blundstone','{}'),('Oroton','{}'),('Mimco','{}'),
('St. John''s Bay','{}'),('Croft & Barrow','{}'),('Liz Claiborne','{}'),('Jones New York','{}'),('Anne Klein','{}'),('Evan Picone','{}'),('Koret','{}'),
('Gunne Sax','{}'),('Jessica McClintock','{}'),('Laura Ashley','{}'),('Biba','{}'),('Mary Quant','{}'),('Ossie Clark','{}'),('Lilly Pulitzer','{}'),
('Vineyard Vines','{}'),('Southern Tide','{}'),('Johnnie-O','{}'),('Peter Millar','{}'),('Faherty','{}'),('Buck Mason','{}'),('Todd Snyder','{}'),
('Alex Mill','{}'),('Outerknown','{}'),('Pact','{}'),('Tentree','{}'),('Allbirds','{}'),('Rothy''s','{}'),('Tretorn','{}'),('LoveShackFancy','{}'),
('For Love & Lemons','{}'),('Princess Polly','{}'),('Edikted','{}'),('Motel Rocks',array['Motel']),('Jaded London','{}'),('Minga London','{}'),
('Unif','{}'),('Dolls Kill','{}'),('Killstar','{}'),('Disturbia','{}'),('Lazy Oaf','{}'),('Lucy & Yak','{}'),('House of CB','{}'),('Meshki','{}'),
('Oh Polly','{}'),('Bardot','{}'),('Hello Molly','{}'),('Showpo','{}'),('Beginning Boutique','{}'),('Tiger Mist','{}'),('White Fox','{}'),
('Lioness','{}'),('I.AM.GIA','{}'),('Lisa Says Gah','{}'),('With Jéan','{}'),('Réalisation Par','{}'),('Orseund Iris','{}'),('Miaou','{}'),
('Heaven by Marc Jacobs','{}'),('Praying','{}'),('Chopova Lowena','{}'),('Collina Strada','{}'),('Puppets and Puppets','{}'),('Telfar','{}'),
('Brandon Blackwood','{}'),('By Far','{}'),('Staud','{}'),('Mansur Gavriel','{}'),('Danse Lente','{}'),('JW Pei','{}'),('Baggu','{}'),('Cluse','{}'),
('Disney',array['ดิสนีย์']),('Sanrio','{}'),('Hello Kitty','{}'),('Universal Studios','{}'),('Hard Rock Cafe','{}'),
('Planet Hollywood','{}'),('Screen Stars','{}'),('Brockum','{}'),('Giant','{}'),('Delta','{}'),('Tultex','{}'),('Anvil','{}'),('Winterland','{}'),
('Liquid Blue','{}'),('The Mountain','{}'),('Warner Bros.','{}'),('Looney Tunes','{}'),('Carter''s','{}'),('OshKosh B''gosh','{}'),('Gymboree','{}'),
('The Children''s Place','{}'),('Mothercare','{}'),('Jacadi','{}'),('Bonpoint','{}'),('Tartine et Chocolat','{}'),('Mayoral','{}'),('Absorba','{}'),
('Mini Rodini','{}'),('Bobo Choses','{}'),('Miki House','{}'),('Mezzo Piano','{}'),('Familiar','{}'),('Baby Gap','{}'),('Zara Kids','{}'),
('Next Kids','{}'),('Jaspal',array['ยัสปาล']),('CPS',array['CPS Chaps','ซีพีเอส']),('Lyn',array['LYN Around']),
('Quinn',array['ควินน์']),('AIIZ',array['เอทูแซด','A to Z']),
('Greyhound',array['Greyhound Original','เกรฮาวด์']),('Smileyhound','{}'),('Flynow',array['Fly Now','Flynow III']),
('Kloset',array['โคลเซ็ท']),('Issue',array['อิชชู่']),('Sretsis',array['สเรทซิส']),
('Disaya',array['ดิษยา']),('Boudoir by Disaya','{}'),('Milin',array['มิลิน']),('Asava',array['อาซาว่า']),('ASV','{}'),
('Vatanika',array['วทานิกา']),('Vickteerut','{}'),('Vinn Patararin','{}'),('Tube Gallery','{}'),('Janesuda','{}'),
('Rotsaniyom',array['รสนิยม']),('Theatre','{}'),('Zenithorial','{}'),('Kai','{}'),('Senada','{}'),('Painkiller','{}'),('Poem','{}'),
('Tohns',array['ธรส์']),('T and T',array['TandT','T-and-T']),('Matter Makers','{}'),('Leisure Projects','{}'),
('Carnival',array['คาร์นิวัล']),('Gentlewoman',array['เจนเทิลวูแมน','GW']),('Merge','{}'),
('Promthong',array['พร้อมทอง']),('Maison Keeps','{}'),('Atipa','{}'),('Homeboy','{}'),('Twotwice','{}'),('Mitr',array['มิตร']),
('Kalyana by Mitr','{}'),('Rally Movement','{}'),('Pomelo',array['โพเมโล']),('Yuedpao',array['ยืดเปล่า']),('Sarin','{}'),
('Theremin','{}'),('Wacay','{}'),('Voranida','{}'),('Kanni Studio','{}'),('Kiddi.s','{}'),
('Daddy and the Muscle Academy',array['Daddy & the Muscle Academy']),('Blackdog BKK',array['Blackdog']),('NWL Studio','{}'),
('Mc Jeans',array['แม็คยีนส์','Mc']),('Warrix',array['วอริกซ์']),('Moreloop','{}'),
('Kwankao',array['ขวัญข้าว']),('Nicha','{}'),('O&B',array['โอแอนด์บี']),('Rainbou','{}'),('Bangkok Tales','{}'),
('Vara',array['วาระ']),('Charin Bag','{}'),('A Treasure Box',array['Lady Treasure Box']),('Kanita Leather','{}'),
('Akkara',array['อัคระ']),('Triangle.tohold','{}'),('Awarin',array['อวารินทร์']),('Polarboll','{}'),('Labella','{}'),
('Sugar Monday','{}'),('Peppershimmer','{}'),('Jacob International',array['จาคอบ']),('Age Free','{}'),('Naraya',array['นารายา']),
('Troopers','{}'),('Lamo','{}'),('Aristotle','{}'),('Pipatchara','{}'),('Boyy','{}'),('Piccoro','{}'),('Flaws','{}'),('Lom','{}'),('Daily Squad','{}'),
('Not For Everyone','{}'),('Sanea','{}'),('Onarin','{}'),('Magarines',array['Margarines']),('Pleased','{}'),('Stolen Studios','{}'),
('Hide',array['H by Hide']),('Plain Jayne','{}'),('Virgin X','{}'),('I Am Water','{}'),('Blulagoon','{}'),('Landmeé','{}'),('Lick and Promise','{}'),
('Pennyy Pincher','{}'),('The Apple Buns','{}'),('Try by Yorata','{}'),('Notep','{}'),('Issarapap','{}'),('Aimer','{}'),('Gongdid Design','{}'),
('Oyster Footwear','{}'),('SSAP','{}'),('Q Design and Play','{}'),('Pasu','{}'),('Urban Dude','{}'),('Archibald','{}'),('Mango Mojito','{}'),
('Nanyang',array['นันยาง']),('Gambol',array['แกมโบล']),('Aerosoft',array['แอโรซอฟ']),
('Breaker',array['เบรกเกอร์']),('Baoji',array['บาโอจิ']),('Grand Sport',array['แกรนด์สปอร์ต']),
('FBT','{}'),('Pan',array['แพน']),('Ari','{}'),('Ego Sport','{}'),('Kool Sport','{}'),('Taywin','{}'),
('Jim Thompson',array['จิม ทอมป์สัน']),('Pasaya','{}'),('Doi Tung',array['ดอยตุง']),
('Double Goose',array['ห่านคู่']),('GQ',array['GQ Apparel']),('Hara',array['ฮาร่า']),('Big John','{}'),('Camel Active','{}'),
('ELLE',array['แอล']),('BSC',array['บีเอสซี']),('Cherilon',array['เชอรีล่อน']),('Soda','{}'),('Playhound','{}'),
('27 Friday','{}'),('Iora','{}'),('Dapper',array['แดปเปอร์']),('Realistic Situation','{}'),('Indigoskin','{}'),
('Pronto Denim',array['Pronto']),('Piger Works','{}')
on conflict (key) do nothing;

-- ---------- Items listed before this: same treatment ----------
update listings set data = data || jsonb_build_object('brand', brand_find(data->>'brand'))
  where coalesce(data->>'brand', '—') <> '—' and brand_find(data->>'brand') is not null and brand_find(data->>'brand') <> data->>'brand';
insert into brand_requests (name, key, listing, seller, times)
  select left(min(data->>'brand'), 40), brand_key(data->>'brand'), min(id), (array_agg(seller order by id))[1], count(*)
  from listings where coalesce(trim(data->>'brand'), '') not in ('', '—') and brand_find(data->>'brand') is null
  group by brand_key(data->>'brand')
on conflict (key) do nothing;

notify pgrst, 'reload schema';

-- 15. Safe orders and order problems (same as upgrade-safe-orders.sql)
-- ---------- Shipping prices ----------
-- CHANGE PRICES HERE: Table Editor > ship_prices. The app picks them up by itself. Baht per parcel size.
create table if not exists ship_prices (
  pos int primary key,                 -- order in the app
  courier text not null unique,
  s int not null check (s >= 0),       -- up to 1 kg
  m int not null check (m >= 0),       -- up to 3 kg
  l int not null check (l >= 0),       -- up to 5 kg
  xl int not null check (xl >= 0)      -- up to 10 kg
);
insert into ship_prices (pos, courier, s, m, l, xl) values
  (1, 'Flash', 45, 55, 70, 125),
  (2, 'KEX (Kerry)', 55, 65, 85, 150),
  (3, 'ไปรษณีย์ไทย EMS / Thailand Post EMS', 75, 145, 225, 495)
on conflict do nothing;
alter table ship_prices enable row level security;
drop policy if exists "ship prices read" on ship_prices;
create policy "ship prices read" on ship_prices for select using (true);
revoke all on ship_prices from anon, authenticated;
grant select on ship_prices to anon, authenticated;

-- ---------- Orders are placed only through place_orders() ----------
drop policy if exists "orders: buyer places" on orders;
revoke all on orders from anon, authenticated;
grant select on orders to authenticated;
alter table orders add column if not exists cancelled_at timestamptz;
alter table orders drop constraint if exists orders_status_check;
alter table orders add constraint orders_status_check
  check (status in ('paid','shipped','delivered','cancelled','refunded'));

-- lids = the listings, cour = the courier's name in ship_prices, aid = one of your saved addresses,
-- shown = the total the buyer saw. If the real total is different, nothing is ordered.
-- Makes one order per seller; either all of them are placed or none. Returns the order numbers.
create or replace function place_orders(lids bigint[], cour text, aid bigint, shown int) returns bigint[]
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); a addresses; sp ship_prices; g record; fee int; tot int := 0; ids bigint[] := '{}'; oid bigint; n int;
begin
  if me is null then raise exception 'LOGIN'; end if;
  select count(distinct x) into n from unnest(lids) x;
  if n = 0 or n > 50 then raise exception 'EMPTY'; end if;
  select * into a from addresses where id = aid and owner = me;
  if a.id is null then raise exception 'ADDRESS'; end if;
  select * into sp from ship_prices where courier = cour;
  if sp.pos is null then raise exception 'PRICE'; end if;
  -- lock the items: if two people order at once, the second one waits here and then finds it sold
  perform 1 from listings where id = any(lids) order by id for update;
  if (select count(*) from listings where id = any(lids) and coalesce(data->>'sold', 'false') <> 'true') <> n then
    raise exception 'SOLD'; end if;
  if exists (select 1 from listings where id = any(lids) and seller = me) then raise exception 'OWN'; end if;

  for g in
    with x as (
      select l.*, case when l.data->>'cat' = 'bottoms' then 'pants' else coalesce(l.data->>'cat', 'tops') end as cat,
        -- the seller's price, or your accepted offer if that's lower
        least(l.price, (select o.amount from offers o where o.listing = l.id and o.buyer = me and o.status = 'accepted')) as pay
      from listings l where l.id = any(lids)
    ), y as (
      select x.*, case when x.data->>'ps' in ('s','m','l') then x.data->>'ps'
        when x.cat in ('outerwear','pants','shoes','bags') then 'm' else 's' end as ps from x
    )
    select y.seller, sum(y.pay)::int as sub,
      sum(case y.ps when 's' then 1 when 'm' then 3 else 6 end) as room,   -- same as PSW and psPack in js/ship.js
      jsonb_agg(jsonb_build_object('db', y.id, 'id', 1000 + y.id, 'title', y.title, 'brand', coalesce(y.data->>'brand', '—'),
        'size', coalesce(y.data->>'size', 'M'), 'raw', true, 'price', y.pay,
        'photo', case when y.data->'photos'->>0 ~ '^https?:' then y.data->'photos'->>0 end,
        'clr', coalesce(y.data->>'clr', 'black'), 'cat', y.cat, 'col', y.id, 'ps', y.ps) order by y.id) as its
    from y group by y.seller order by y.seller
  loop
    fee := case when g.room <= 1 then sp.s when g.room <= 3 then sp.m when g.room <= 6 then sp.l else sp.xl end;
    insert into orders (buyer, seller, seller_name, items, item_total, ship_fee, total, courier, address)
      values (me, g.seller, (select nullif(name, 'user') from profiles where id = g.seller), g.its, g.sub, fee, g.sub + fee, sp.courier,
        jsonb_build_object('name', a.name, 'phone', a.phone, 'line', a.line, 'subdistrict', a.subdistrict, 'district', a.district,
          'province', a.province, 'area_en', a.area_en, 'postcode', a.postcode))
      returning id into oid;
    ids := ids || oid; tot := tot + g.sub + fee;
  end loop;
  if tot is distinct from shown then raise exception 'PRICE'; end if;   -- undoes everything above
  return ids;
end $$;
revoke all on function place_orders(bigint[], text, bigint, int) from public, anon;
grant execute on function place_orders(bigint[], text, bigint, int) to authenticated;

-- An item with a running or finished order can't be put back on sale (cancelled ones can)
create or replace function listing_unsell() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if coalesce(old.data->>'sold', 'false') = 'true' and coalesce(new.data->>'sold', 'false') <> 'true'
     and exists (select 1 from orders o where o.seller = old.seller and o.status in ('paid','shipped','delivered')
       and o.items @> jsonb_build_array(jsonb_build_object('db', old.id))) then
    raise exception 'HAS_ORDER'; end if;
  return new;
end $$;
drop trigger if exists listing_unsell on listings;
create trigger listing_unsell before update of data on listings for each row execute function listing_unsell();

-- ---------- Problems ----------
create table if not exists order_problems (
  id bigint generated always as identity primary key,
  order_id bigint not null unique references orders on delete cascade,
  kind text not null check (kind in ('missing','wrong','fake','damaged')),
  details text not null check (char_length(details) between 5 and 500),
  reply text check (char_length(reply) <= 500),          -- the seller's side
  status text not null default 'open' check (status in ('open','solved','refund','closed')),
  note text check (char_length(note) <= 500),            -- the team's answer; the buyer and the seller see it
  created_at timestamptz not null default now(),
  decided_at timestamptz,
  decided_by uuid references auth.users on delete set null
);
alter table order_problems enable row level security;
drop policy if exists "problems: buyer or seller reads" on order_problems;
create policy "problems: buyer or seller reads" on order_problems for select to authenticated
  using (exists (select 1 from orders o where o.id = order_id and auth.uid() in (o.buyer, o.seller)));
revoke all on order_problems from anon, authenticated;
grant select (id, order_id, kind, details, reply, status, note, created_at, decided_at) on order_problems to authenticated;

-- seller: mark as shipped, or correct the tracking number (the ship date stays the first one)
create or replace function order_ship(oid bigint, track text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if coalesce(length(trim(track)),0) not between 4 and 40 then raise exception 'Enter a tracking number'; end if;
  update orders set status = 'shipped', tracking = trim(track), shipped_at = coalesce(shipped_at, now())
   where id = oid and seller = auth.uid() and status in ('paid','shipped');
  if not found then raise exception 'NOT_NOW'; end if;
end $$;

-- buyer: mark as received (this also closes an open "it never arrived")
create or replace function order_received(oid bigint) returns void
language plpgsql security definer set search_path = public as $$
begin
  update orders set status = 'delivered', delivered_at = now()
   where id = oid and buyer = auth.uid() and status = 'shipped';
  if not found then raise exception 'NOT_NOW'; end if;
  update order_problems set status = 'solved' where order_id = oid and kind = 'missing' and status = 'open';
end $$;

-- buyer: cancel, only if the seller is late. The item stays off sale until the seller puts it back.
create or replace function order_cancel_late(oid bigint) returns void
language plpgsql security definer set search_path = public as $$
begin
  update orders set status = 'cancelled', cancelled_at = now()
   where id = oid and buyer = auth.uid() and status = 'paid' and created_at < now() - interval '3 days';
  if not found then raise exception 'NOT_NOW'; end if;
end $$;

-- buyer: report a problem
create or replace function problem_open(oid bigint, why text, txt text) returns void
language plpgsql security definer set search_path = public as $$
declare o orders;
begin
  select * into o from orders where id = oid and buyer = auth.uid() for update;
  if o.id is null then raise exception 'NOT_NOW'; end if;
  if not (o.status = 'shipped' or (o.status = 'delivered' and why <> 'missing' and o.delivered_at > now() - interval '3 days')) then
    raise exception 'NOT_NOW'; end if;
  insert into order_problems as p (order_id, kind, details) values (oid, why, trim(txt))
    on conflict (order_id) do update set kind = excluded.kind, details = excluded.details, reply = null, status = 'open', created_at = now()
      where p.status = 'solved';                          -- after the team has decided, it can't be opened again
  if not found then raise exception 'NOT_NOW'; end if;
end $$;

-- buyer: it's sorted out
create or replace function problem_solved(oid bigint) returns void
language plpgsql security definer set search_path = public as $$
begin
  update order_problems p set status = 'solved' from orders o
   where p.order_id = oid and o.id = oid and o.buyer = auth.uid() and p.status = 'open';
  if not found then raise exception 'NOT_NOW'; end if;
end $$;

-- seller: tell their side
create or replace function problem_reply(oid bigint, txt text) returns void
language plpgsql security definer set search_path = public as $$
begin
  update order_problems p set reply = nullif(trim(coalesce(txt, '')), '') from orders o
   where p.order_id = oid and o.id = oid and o.seller = auth.uid() and p.status = 'open';
  if not found then raise exception 'NOT_NOW'; end if;
end $$;

-- team: open problems (empty for everyone else)
create or replace function problem_queue()
returns table (id bigint, order_id bigint, kind text, details text, reply text, created_at timestamptz, buyer uuid, seller uuid,
  items jsonb, total int, courier text, tracking text, ordered_at timestamptz, shipped_at timestamptz, delivered_at timestamptz)
language sql stable security definer set search_path = public as $$
  select p.id, o.id, p.kind, p.details, p.reply, p.created_at, o.buyer, o.seller,
    o.items, o.total, o.courier, o.tracking, o.created_at, o.shipped_at, o.delivered_at
  from order_problems p join orders o on o.id = p.order_id
  where p.status = 'open' and is_team() order by p.created_at
$$;

-- team: refund or not, with a reason both people can read.
-- This only marks the order: no money moves until a payment provider is connected.
create or replace function problem_decide(pid bigint, refund boolean, txt text) returns void
language plpgsql security definer set search_path = public as $$
declare p order_problems;
begin
  if not is_team() then raise exception 'Only the Relo team can do this'; end if;
  if char_length(trim(coalesce(txt, ''))) < 3 then raise exception 'Write a reason'; end if;
  update order_problems set status = case when refund then 'refund' else 'closed' end, note = trim(txt),
    decided_at = now(), decided_by = auth.uid() where id = pid and status = 'open' returning * into p;
  if p.id is null then raise exception 'Already checked'; end if;
  if refund then update orders set status = 'refunded' where id = p.order_id; end if;
end $$;

revoke all on function order_ship(bigint, text), order_received(bigint), order_cancel_late(bigint), problem_open(bigint, text, text),
  problem_solved(bigint), problem_reply(bigint, text), problem_queue(), problem_decide(bigint, boolean, text) from public, anon;
grant execute on function order_ship(bigint, text), order_received(bigint), order_cancel_late(bigint), problem_open(bigint, text, text),
  problem_solved(bigint), problem_reply(bigint, text), problem_queue(), problem_decide(bigint, boolean, text) to authenticated;

notify pgrst, 'reload schema';

-- 16. Messages without an offer (same as upgrade-chat.sql)
-- A chat is a row in "offers" (one per buyer per item). Until the buyer offers a price its status is 'chat' and amount is empty;
-- make_offer() then turns the same row into a normal offer, so everything stays in one chat.
alter table offers alter column amount drop not null;
alter table offers drop constraint if exists offers_status_check;
alter table offers add constraint offers_status_check check (status in ('pending','accepted','declined','countered','chat'));
alter table offers drop constraint if exists offers_amount_needed;
alter table offers add constraint offers_amount_needed check (amount is not null or status = 'chat');

-- Send the first message. Give a listing (buyer asks the seller) or an order (either side writes to the other).
-- If the two already have a chat about it, the message goes there. Returns the chat.
create or replace function start_chat(lid bigint, oid bigint, txt text) returns offers
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); l listings; r orders; o offers; b uuid; ids bigint[]; m text := trim(coalesce(txt, ''));
begin
  if me is null then raise exception 'not logged in'; end if;
  if char_length(m) not between 1 and 1000 or left(m, 1) = '§' then raise exception 'Write a message first'; end if;

  if oid is not null then
    select * into r from orders where id = oid and me in (buyer, seller);
    if r.id is null or r.seller is null then raise exception 'Order not found'; end if;
    b := r.buyer;
    ids := array(select (x->>'db')::bigint from jsonb_array_elements(r.items) x where x->>'db' is not null);
    select * into o from offers where buyer = b and seller = r.seller and listing = any(ids) order by id desc limit 1;
    if o.id is null then select * into l from listings where id = any(ids) and seller = r.seller order by id limit 1; end if;
  else
    b := me;
    select * into l from listings where id = lid;
    if l.seller = me then raise exception 'This is your own item'; end if;
    select * into o from offers where listing = lid and buyer = me;
    if o.id is null and l.data->>'sold' = 'true' then raise exception 'This item has been sold'; end if;
  end if;

  if o.id is null then
    if l.id is null then raise exception 'Listing not found'; end if;
    if oid is null and (select count(*) from offers where buyer = me and created_at > now() - interval '1 day') >= 50 then
      raise exception 'Too many new chats today'; end if;
    insert into offers (listing, buyer, seller, status) values (l.id, b, l.seller, 'chat')
      on conflict (listing, buyer) do nothing;
    select * into o from offers where listing = l.id and buyer = b;
  end if;
  insert into messages (offer, sender, body) values (o.id, me, m);   -- refused if one of you blocked the other
  return o;
end $$;
revoke all on function start_chat(bigint, bigint, text) from public, anon;
grant execute on function start_chat(bigint, bigint, text) to authenticated;

notify pgrst, 'reload schema';

-- 17. Fees and boosted listings (same as upgrade-fees.sql)
-- ---------- The fee numbers ----------
create table if not exists fees (key text primary key, value numeric not null check (value >= 0), note text);
alter table fees enable row level security;
drop policy if exists "fees read" on fees;
create policy "fees read" on fees for select using (true);
revoke all on fees from anon, authenticated;
grant select on fees to anon, authenticated;
insert into fees (key, value, note) values
  ('buyer_protection_pct', 5,  'Buyer protection: % of the item prices, paid by the buyer'),
  ('transaction_fee',      20, 'Fixed fee in baht for each checkout, paid by the buyer'),
  ('seller_commission_pct',0,  'Commission: % of the item prices taken from what the seller gets'),
  ('boost_price',          30, 'Price of one boost in baht, paid by the seller'),
  ('boost_hours',          48, 'How long one boost lasts, in hours')
on conflict (key) do nothing;

create or replace function fee(k text) returns numeric
language sql stable security definer set search_path = public as $$
  select coalesce((select value from fees where key = k), 0)
$$;

-- what each order paid in fees (the buyer's total includes buyer_fee; the seller gets total - buyer_fee - seller_fee)
alter table orders add column if not exists buyer_fee int not null default 0;
alter table orders add column if not exists seller_fee int not null default 0;

-- ---------- place_orders, now with fees (same as upgrade-safe-orders.sql otherwise) ----------
-- Buyer protection is worked out per seller's order and rounded to whole baht; the transaction fee is added once, on the first order.
create or replace function place_orders(lids bigint[], cour text, aid bigint, shown int) returns bigint[]
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); a addresses; sp ship_prices; g record; fee int; bf int; sf int; tot int := 0; ids bigint[] := '{}'; oid bigint; n int;
  pct numeric := fee('buyer_protection_pct'); fixed int := round(fee('transaction_fee')); spct numeric := fee('seller_commission_pct');
begin
  if me is null then raise exception 'LOGIN'; end if;
  select count(distinct x) into n from unnest(lids) x;
  if n = 0 or n > 50 then raise exception 'EMPTY'; end if;
  select * into a from addresses where id = aid and owner = me;
  if a.id is null then raise exception 'ADDRESS'; end if;
  select * into sp from ship_prices where courier = cour;
  if sp.pos is null then raise exception 'PRICE'; end if;
  perform 1 from listings where id = any(lids) order by id for update;
  if (select count(*) from listings where id = any(lids) and coalesce(data->>'sold', 'false') <> 'true') <> n then
    raise exception 'SOLD'; end if;
  if exists (select 1 from listings where id = any(lids) and seller = me) then raise exception 'OWN'; end if;

  for g in
    with x as (
      select l.*, case when l.data->>'cat' = 'bottoms' then 'pants' else coalesce(l.data->>'cat', 'tops') end as cat,
        least(l.price, (select o.amount from offers o where o.listing = l.id and o.buyer = me and o.status = 'accepted')) as pay
      from listings l where l.id = any(lids)
    ), y as (
      select x.*, case when x.data->>'ps' in ('s','m','l') then x.data->>'ps'
        when x.cat in ('outerwear','pants','shoes','bags') then 'm' else 's' end as ps from x
    )
    select y.seller, sum(y.pay)::int as sub,
      sum(case y.ps when 's' then 1 when 'm' then 3 else 6 end) as room,
      jsonb_agg(jsonb_build_object('db', y.id, 'id', 1000 + y.id, 'title', y.title, 'brand', coalesce(y.data->>'brand', '—'),
        'size', coalesce(y.data->>'size', 'M'), 'raw', true, 'price', y.pay,
        'photo', case when y.data->'photos'->>0 ~ '^https?:' then y.data->'photos'->>0 end,
        'clr', coalesce(y.data->>'clr', 'black'), 'cat', y.cat, 'col', y.id, 'ps', y.ps) order by y.id) as its
    from y group by y.seller order by y.seller
  loop
    fee := case when g.room <= 1 then sp.s when g.room <= 3 then sp.m when g.room <= 6 then sp.l else sp.xl end;
    bf := floor(g.sub * pct / 100 + 0.5)::int + case when cardinality(ids) = 0 then fixed else 0 end;   -- same sums as js/fees.js
    sf := floor(g.sub * spct / 100 + 0.5)::int;
    insert into orders (buyer, seller, seller_name, items, item_total, ship_fee, buyer_fee, seller_fee, total, courier, address)
      values (me, g.seller, (select nullif(name, 'user') from profiles where id = g.seller), g.its, g.sub, fee, bf, sf, g.sub + fee + bf, sp.courier,
        jsonb_build_object('name', a.name, 'phone', a.phone, 'line', a.line, 'subdistrict', a.subdistrict, 'district', a.district,
          'province', a.province, 'area_en', a.area_en, 'postcode', a.postcode))
      returning id into oid;
    ids := ids || oid; tot := tot + g.sub + fee + bf;
  end loop;
  if tot is distinct from shown then raise exception 'PRICE'; end if;   -- undoes everything above
  return ids;
end $$;
revoke all on function place_orders(bigint[], text, bigint, int) from public, anon;
grant execute on function place_orders(bigint[], text, bigint, int) to authenticated;

-- ---------- Boosted listings: shown first in Browse with a "Boosted" tag ----------
-- Each boost is a row here (the team can see every boost and what it cost). Payment is a demo for now: no money is taken.
create table if not exists boosts (
  id bigint generated always as identity primary key,
  listing bigint not null references listings on delete cascade,
  seller uuid not null references auth.users on delete cascade,
  price int not null,
  starts_at timestamptz not null default now(),
  ends_at timestamptz not null
);
create index if not exists boosts_ends on boosts (ends_at);
alter table boosts enable row level security;
drop policy if exists "boosts read" on boosts;
create policy "boosts read" on boosts for select using (true);
revoke all on boosts from anon, authenticated;
grant select (listing, ends_at) on boosts to anon, authenticated;   -- everyone sees which items are boosted, nothing else

-- Boost your own item. Boosting again while it's still boosted adds the time on to the end. Returns when the boost ends.
create or replace function boost_listing(lid bigint) returns timestamptz
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); l listings; st timestamptz; en timestamptz;
begin
  if me is null then raise exception 'LOGIN'; end if;
  select * into l from listings where id = lid;
  if l.id is null or l.seller <> me then raise exception 'NOT_YOURS'; end if;
  if coalesce(l.data->>'sold', 'false') = 'true' then raise exception 'SOLD'; end if;
  if fee('boost_hours') <= 0 then raise exception 'OFF'; end if;
  st := greatest(now(), coalesce((select max(ends_at) from boosts where listing = lid), now()));
  if st > now() + interval '30 days' then raise exception 'TOO_LONG'; end if;
  en := st + make_interval(secs => fee('boost_hours') * 3600);
  insert into boosts (listing, seller, price, starts_at, ends_at) values (lid, me, round(fee('boost_price')), st, en);
  return en;
end $$;
revoke all on function boost_listing(bigint) from public, anon;
grant execute on function boost_listing(bigint) to authenticated;

notify pgrst, 'reload schema';
