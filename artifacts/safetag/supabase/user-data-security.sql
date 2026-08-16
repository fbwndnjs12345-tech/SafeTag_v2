-- SafeTag user-data security + item-registration fix.
-- Apply this migration in the Supabase SQL Editor.
-- Safe to re-run: it does not delete existing items or change QR tokens.

-- 1) Guarantee that the currently authenticated Auth user has a matching
--    public.users row before an item is inserted. This is a recovery path for
--    any Auth users created before/while the auth trigger was unavailable.
create or replace function public.ensure_current_user_profile()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  current_user_id uuid := auth.uid();
  auth_email text;
  auth_full_name text;
  auth_avatar_url text;
begin
  if current_user_id is null then
    raise exception 'Authentication required';
  end if;

  select
    email,
    raw_user_meta_data ->> 'full_name',
    raw_user_meta_data ->> 'avatar_url'
  into auth_email, auth_full_name, auth_avatar_url
  from auth.users
  where id = current_user_id;

  if not found then
    raise exception 'Authenticated user does not exist in auth.users';
  end if;

  insert into public.users (id, email, full_name, avatar_url)
  values (
    current_user_id,
    coalesce(auth_email, ''),
    auth_full_name,
    auth_avatar_url
  )
  on conflict (id) do nothing;
end;
$$;

grant execute on function public.ensure_current_user_profile() to authenticated;

-- 2) Keep the Auth -> public.users trigger in place for all future Google,
--    Kakao, and other Supabase Auth sign-ins.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.users (id, email, full_name, avatar_url)
  values (
    new.id,
    coalesce(new.email, ''),
    new.raw_user_meta_data ->> 'full_name',
    new.raw_user_meta_data ->> 'avatar_url'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

-- 3) Backfill only missing profile rows for existing Auth users.
--    Existing public.users rows are untouched.
insert into public.users (id, email, full_name, avatar_url)
select
  au.id,
  coalesce(au.email, ''),
  au.raw_user_meta_data ->> 'full_name',
  au.raw_user_meta_data ->> 'avatar_url'
from auth.users au
on conflict (id) do nothing;

-- 4) Remove the broad testing policies that expose all item/user rows.
drop policy if exists "Public can view items for admin testing" on public.items;
drop policy if exists "Public can view users for admin testing" on public.users;

-- 5) Reassert the intended item isolation and ownership rules.
drop policy if exists "Users can view own items" on public.items;
create policy "Users can view own items"
  on public.items
  for select
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own items" on public.items;
create policy "Users can insert own items"
  on public.items
  for insert
  with check (auth.uid() = user_id);
