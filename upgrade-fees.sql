-- Relo upgrade: fees and boosted listings.
-- Run ONCE: Supabase dashboard > SQL Editor > New query > paste all of this > Run. Safe to run again (keeps your fee numbers).
-- Needs upgrade-safe-orders.sql first. If you ever run upgrade-safe-orders.sql again, run this file again after it.
--
-- TO CHANGE A FEE: Table Editor > fees > change "value" > Save. New orders and boosts use it straight away
-- (orders already placed keep the fees they had). Everyone can read this table; only you can change it.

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
