-- Relo upgrade: custom offers (at most 60% off), counteroffers, and one chat per buyer per item.
-- Run this on a database that was set up with an older setup.sql:
-- Supabase dashboard > SQL Editor > New query > paste all of this > Run.
-- It is safe to run again (e.g. if you ran an earlier version of this file).
-- New databases don't need it: setup.sql already includes it.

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
