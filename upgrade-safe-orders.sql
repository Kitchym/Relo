-- Relo upgrade: safe orders ("all sales are final", with exceptions) and order problems.
-- Run ONCE: Supabase dashboard > SQL Editor > New query > paste all of this > Run. Safe to run again.
-- Needs these first: upgrade-orders.sql, upgrade-trust.sql, upgrade-brands.sql (it has the team table).
-- If you run this file again later, run upgrade-fees.sql again after it (that one adds the fees to place_orders).
--
-- THE RULES (to change the 3 days: edit both functions below, and DAYS in js/problems.js)
--   - The database works out every price. The app only says which items the buyer wants.
--   - No cancelling. Exception: the seller hasn't shipped 3 days after the order.
--   - "There's a problem" (never arrived, wrong item, fake, damaged) goes to your team, up to 3 days after receiving it.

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
