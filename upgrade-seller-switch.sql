-- Relo: an on/off switch for the seller check (name, ship-from address and ID before listing).
-- Running this file turns the check OFF, for testing. Needs upgrade-sellers.sql first.
-- Switch it back ON later: Table Editor > app_settings > row "seller_check" > set value to true > Save.
create table if not exists app_settings (key text primary key, value boolean not null);
alter table app_settings enable row level security;
drop policy if exists "settings read" on app_settings;
create policy "settings read" on app_settings for select using (true);
revoke all on app_settings from anon, authenticated;
grant select on app_settings to anon, authenticated;
insert into app_settings values ('seller_check', false) on conflict (key) do update set value = false;

-- Who may list items: anyone logged in while the check is off; otherwise anyone who has sent their details and wasn't rejected.
create or replace function can_sell() returns boolean
language sql stable security definer set search_path = public as $$
  select auth.uid() is not null and (
    coalesce((select value from app_settings where key = 'seller_check'), true) = false
    or exists (select 1 from sellers where id = auth.uid() and status in ('pending','approved')))
$$;
revoke all on function can_sell() from public, anon;
grant execute on function can_sell() to authenticated;

notify pgrst, 'reload schema';
