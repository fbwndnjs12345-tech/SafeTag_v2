-- SafeTag final-admin role management.
-- The root account remains the only account allowed to grant/revoke final-admin status.
-- Final admins retain the same Admin capabilities as regular admins; the role only
-- adds access to controls explicitly restricted to final admins (such as maintenance).

alter table public.admins
  add column if not exists is_final_admin boolean not null default false;

-- The original SafeTag owner is always the protected root/final administrator.
update public.admins
set is_final_admin = true
where user_id = '35d265d9-12e6-497c-bf5d-4ef389a94bfb'::uuid;

create or replace function public.is_safetag_final_admin()
returns boolean
language sql
security definer
set search_path = ''
stable
as $$
  select exists (
    select 1
    from public.admins a
    where a.user_id = (select auth.uid())
      and a.is_final_admin = true
  );
$$;

revoke all on function public.is_safetag_final_admin() from public, anon;
grant execute on function public.is_safetag_final_admin() to authenticated;

-- Recreate the admin listing RPC because its return shape now includes the role.
drop function if exists public.admin_list_admins(text, integer, integer);

create function public.admin_list_admins(p_search text default '', p_limit integer default 20, p_offset integer default 0)
returns table (
  user_id uuid,
  email text,
  full_name text,
  avatar_url text,
  admin_created_at timestamptz,
  is_active boolean,
  is_final_admin boolean,
  total_count bigint
)
language sql
security definer
set search_path = ''
as $$
  select
    a.user_id,
    u.email,
    u.full_name,
    u.avatar_url,
    a.created_at,
    u.is_active,
    a.is_final_admin,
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

revoke all on function public.admin_list_admins(text, integer, integer) from public, anon, authenticated;
grant execute on function public.admin_list_admins(text, integer, integer) to authenticated;

-- Only the protected root account may grant or revoke the final-admin role.
create or replace function public.admin_set_final_admin(p_user_id uuid, p_is_final_admin boolean)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_root_admin uuid := '35d265d9-12e6-497c-bf5d-4ef389a94bfb'::uuid;
begin
  if (select auth.uid()) <> v_root_admin then
    raise exception 'Not authorized';
  end if;

  if p_user_id is null then
    raise exception 'User ID is required';
  end if;

  if not exists (select 1 from public.admins where user_id = p_user_id) then
    raise exception 'Administrator not found';
  end if;

  if p_user_id = v_root_admin and coalesce(p_is_final_admin, false) = false then
    raise exception 'The root administrator cannot be demoted';
  end if;

  perform pg_advisory_xact_lock(hashtextextended('safetag_admin_final_role', 0));

  update public.admins
  set is_final_admin = coalesce(p_is_final_admin, false)
  where user_id = p_user_id;

  return true;
end;
$$;

revoke all on function public.admin_set_final_admin(uuid, boolean) from public, anon, authenticated;
grant execute on function public.admin_set_final_admin(uuid, boolean) to authenticated;

-- Final administrators are allowed to manage maintenance settings. The root account
-- remains a final administrator, and only the root account can change final-admin roles.
create or replace function public.admin_update_maintenance_settings(
  p_enabled boolean,
  p_message text,
  p_expected_end_at timestamptz default null,
  p_allow_qr boolean default true
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  normalized_message text := btrim(coalesce(p_message, ''));
  result jsonb;
begin
  if not (select public.is_safetag_final_admin()) then
    raise exception 'Not authorized';
  end if;

  if normalized_message = '' or length(normalized_message) > 5000 then
    raise exception 'Invalid maintenance message';
  end if;

  update public.app_settings
  set value = case when p_enabled then 'true' else 'false' end, updated_at = now(), updated_by = auth.uid()
  where key = 'maintenance_mode';

  update public.app_settings
  set value = normalized_message, updated_at = now(), updated_by = auth.uid()
  where key = 'maintenance_message';

  update public.app_settings
  set value = coalesce(p_expected_end_at::text, ''), updated_at = now(), updated_by = auth.uid()
  where key = 'maintenance_expected_end_at';

  update public.app_settings
  set value = case when coalesce(p_allow_qr, true) then 'true' else 'false' end, updated_at = now(), updated_by = auth.uid()
  where key = 'maintenance_allow_qr';

  select public.get_maintenance_state() into result;
  return result;
end;
$$;

revoke all on function public.admin_update_maintenance_settings(boolean, text, timestamptz, boolean) from public, anon, authenticated;
grant execute on function public.admin_update_maintenance_settings(boolean, text, timestamptz, boolean) to authenticated;
