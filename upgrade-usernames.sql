-- Relo upgrade: usernames (optional but recommended).
-- Run ONCE: Supabase dashboard > SQL Editor > New query > paste all of this > Run. Safe to run again.
-- Without it usernames still work, but two people could pick the same name.

-- No two people with the same username (ignoring capitals). 'user' is the "not chosen yet" value.
create unique index if not exists profiles_name_unique on profiles (lower(name)) where name <> 'user';

-- 3 to 20 characters, no spaces.
alter table profiles drop constraint if exists profiles_name_format;
alter table profiles add constraint profiles_name_format
  check (name = 'user' or (char_length(name) between 3 and 20 and name !~ '\s')) not valid;

notify pgrst, 'reload schema';
