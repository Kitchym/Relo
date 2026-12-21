-- Relo upgrade: reviews, seller ratings, reports and blocking.
-- Run ONCE: Supabase dashboard > SQL Editor > New query > paste all of this > Run. Safe to run again.
-- Run upgrade-orders.sql first (reviews belong to orders).
--
-- HOW TO CHECK REPORTS (you, the Relo owner):
--   Table Editor > reports. "listing" is the item's id, "reported" is the member's id (find them in "profiles").
--   To take an item down, delete its row in "listings". When you're done, set the report's status to "closed".

-- People can see and place their own orders (the rules in upgrade-orders.sql decide which ones)
revoke all on orders from anon, authenticated;
grant select, insert on orders to authenticated;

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
