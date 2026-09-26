-- Harden SECURITY DEFINER profile helpers against search_path hijacking.
create or replace function public.ensure_current_user_profile()
returns void
language plpgsql
security definer
set search_path = ''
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

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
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

revoke all on function public.handle_new_user() from public, anon, authenticated;
