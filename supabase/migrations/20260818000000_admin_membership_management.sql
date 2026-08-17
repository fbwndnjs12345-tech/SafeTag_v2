create or replace function public.admin_list_admins(p_search text default '', p_limit integer default 20, p_offset integer default 0)
returns table (
  user_id uuid,
  email text,
  full_name text,
  avatar_url text,
  admin_created_at timestamptz,
  is_active boolean,
  total_count bigint
)
language sql
security definer
set search_path = ''
as $$
  select a.user_id, u.email, u.full_name, u.avatar_url, a.created_at, u.is_active,
         count(*) over () as total_count
  from public.admins a
  join public.users u on u.id = a.user_id
  where (select public.is_safetag_admin())
    and (
      nullif(trim(p_search), '') is null
      or u.full_name ilike '%' || trim(p_search) || '%'
      or u.email ilike '%' || trim(p_search) || '%'
      or a.user_id::text ilike '%' || trim(p_search) || '%'
    )
  order by a.created_at asc
  limit greatest(1, least(coalesce(p_limit, 20), 100))
  offset greatest(coalesce(p_offset, 0), 0);
$$;

create or replace function public.admin_search_users(p_search text default '', p_limit integer default 10)
returns table (
  user_id uuid,
  email text,
  full_name text,
  avatar_url text,
  is_active boolean
)
language sql
security definer
set search_path = ''
as $$
  select u.id, u.email, u.full_name, u.avatar_url, u.is_active
  from public.users u
  where (select public.is_safetag_admin())
    and not exists (select 1 from public.admins a where a.user_id = u.id)
    and (
      nullif(trim(p_search), '') is not null
      and (
        u.full_name ilike '%' || trim(p_search) || '%'
        or u.email ilike '%' || trim(p_search) || '%'
        or u.id::text ilike '%' || trim(p_search) || '%'
      )
    )
  order by u.created_at desc
  limit greatest(1, least(coalesce(p_limit, 10), 25));
$$;

create or replace function public.admin_add_admin(p_user_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not (select public.is_safetag_admin()) then
    raise exception 'Not authorized';
  end if;
  if p_user_id is null then
    raise exception 'User ID is required';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('safetag_admin_membership', 0));
  if not exists (select 1 from public.users where id = p_user_id) then
    raise exception 'User not found';
  end if;
  if exists (select 1 from public.admins where user_id = p_user_id) then
    raise exception 'Already an administrator';
  end if;
  insert into public.admins (user_id) values (p_user_id);
  return true;
end;
$$;

create or replace function public.admin_remove_admin(p_user_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  admin_count integer;
begin
  if not (select public.is_safetag_admin()) then
    raise exception 'Not authorized';
  end if;
  if p_user_id is null then
    raise exception 'User ID is required';
  end if;
  if p_user_id = (select auth.uid()) then
    raise exception 'Administrators cannot remove their own membership';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('safetag_admin_membership', 0));
  select count(*) into admin_count from public.admins;
  if admin_count <= 1 then
    raise exception 'Cannot remove the last administrator';
  end if;
  if not exists (select 1 from public.admins where user_id = p_user_id) then
    raise exception 'Administrator not found';
  end if;
  delete from public.admins where user_id = p_user_id;
  return true;
end;
$$;

revoke all on function public.admin_list_admins(text, integer, integer) from public, anon, authenticated;
revoke all on function public.admin_search_users(text, integer) from public, anon, authenticated;
revoke all on function public.admin_add_admin(uuid) from public, anon, authenticated;
revoke all on function public.admin_remove_admin(uuid) from public, anon, authenticated;
grant execute on function public.admin_list_admins(text, integer, integer) to authenticated;
grant execute on function public.admin_search_users(text, integer) to authenticated;
grant execute on function public.admin_add_admin(uuid) to authenticated;
grant execute on function public.admin_remove_admin(uuid) to authenticated;
