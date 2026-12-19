-- Relo upgrade: log in with your username (as well as your email).
-- Run ONCE: Supabase dashboard > SQL Editor > New query > paste all of this > Run. Safe to run again.
-- Needs upgrade-usernames.sql to have run first (usernames live in profiles.name).

-- Wrong-password attempts, to stop people guessing passwords: 10 wrong tries on a username
-- blocks it for 15 minutes. Nobody can read this table from the app.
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
