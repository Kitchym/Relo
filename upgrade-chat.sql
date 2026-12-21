-- Relo upgrade: message a seller without making an offer, and message each other about an order.
-- Run ONCE: Supabase dashboard > SQL Editor > New query > paste all of this > Run. Safe to run again.
-- Needs upgrade-offers.sql, upgrade-orders.sql and upgrade-trust.sql first.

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
