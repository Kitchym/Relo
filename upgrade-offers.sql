-- Relo upgrade: custom offers (at most 60% off) and counteroffers.
-- Run this ONCE on a database that was set up with an older setup.sql:
-- Supabase dashboard > SQL Editor > New query > paste all of this > Run.
-- (New databases don't need it: setup.sql already includes it.)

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
