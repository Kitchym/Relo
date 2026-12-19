-- Relo upgrade: account profile (photo, bio, location) and "Delete my account".
-- Run ONCE: Supabase dashboard > SQL Editor > New query > paste all of this > Run. Safe to run again.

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
