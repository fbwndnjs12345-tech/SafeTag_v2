-- Keep the deployed granular admin permission function in sync with the permission catalog.
create or replace function public.admin_set_permissions(p_user_id uuid, p_permissions text[])
returns boolean
language plpgsql
security definer
volatile
set search_path = ''
as $func$
declare
  root_admin uuid := '35d265d9-12e6-497c-bf5d-4ef389a94bfb'::uuid;
  allowed text[] := array[
    'dashboard.view','users.view','users.manage',
    'items.view','items.manage',
    'scans.view','scans.manage',
    'messages.view','messages.manage',
    'maintenance.view','maintenance.manage',
    'settings.view','settings.manage',
    'admins.view','admins.add','admins.remove','admins.permissions','admins.final'
  ];
  permission_key text;
begin
  if (select auth.uid()) <> root_admin then raise exception 'Not authorized'; end if;
  if not exists (select 1 from public.admins where user_id = p_user_id) then raise exception 'Administrator not found'; end if;
  if p_user_id = root_admin then return true; end if;
  foreach permission_key in array coalesce(p_permissions, array[]::text[]) loop
    if not (permission_key = any(allowed)) then raise exception 'Invalid permission'; end if;
  end loop;
  delete from public.admin_permissions where user_id = p_user_id;
  insert into public.admin_permissions(user_id, permission_key)
  select p_user_id, x.permission_key
  from unnest(coalesce(p_permissions, array[]::text[])) as x(permission_key)
  on conflict do nothing;
  return true;
end;
$func$;