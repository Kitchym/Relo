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
