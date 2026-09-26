-- SafeTag granular administrator permissions.
-- The protected root administrator has all permissions and is the only account
-- allowed to change another administrator's permission set.

create table if not exists public.admin_permissions (
  user_id uuid not null references public.admins(user_id) on delete cascade,
  permission_key text not null,
  created_at timestamptz not null default now(),
  primary key (user_id, permission_key),
  constraint admin_permissions_key_check check (
    permission_key in (
      'dashboard.view',
      'users.view','users.manage',
      'items.view','items.manage',
      'scans.view','scans.manage',
      'messages.view','messages.manage',
      'maintenance.view','maintenance.manage',
      'settings.view','settings.manage',
      'admins.view','admins.add','admins.remove','admins.permissions','admins.final'
    )
  )
);

alter table public.admin_permissions enable row level security;
revoke all on table public.admin_permissions from anon, authenticated;

create or replace function public.is_safetag_admin_permission(p_permission text)
returns boolean
language sql
security definer
stable
set search_path = ''
as $func$
  select
    exists (
      select 1 from public.admins a
      where a.user_id = (select auth.uid())
    )
    and (
      (select auth.uid()) = '35d265d9-12e6-497c-bf5d-4ef389a94bfb'::uuid
      or exists (
        select 1
        from public.admin_permissions ap
        where ap.user_id = (select auth.uid())
          and ap.permission_key = p_permission
      )
    );
$func$;

revoke all on function public.is_safetag_admin_permission(text) from public, anon;
grant execute on function public.is_safetag_admin_permission(text) to authenticated;

create or replace function public.admin_get_my_permissions()
returns table (
  permission_key text
)
language sql
security definer
stable
set search_path = ''
as $func$
  select ap.permission_key
  from public.admin_permissions ap
  where ap.user_id = (select auth.uid())
  order by ap.permission_key;
$func$;

revoke all on function public.admin_get_my_permissions() from public, anon;
grant execute on function public.admin_get_my_permissions() to authenticated;

create or replace function public.admin_get_permissions(p_user_id uuid)
returns table (
  permission_key text
)
language plpgsql
security definer
stable
set search_path = ''
as $func$
begin
  if (select auth.uid()) <> '35d265d9-12e6-497c-bf5d-4ef389a94bfb'::uuid then
    raise exception 'Not authorized';
  end if;
  return query
    select ap.permission_key
    from public.admin_permissions ap
    where ap.user_id = p_user_id
    order by ap.permission_key;
end;
$func$;

revoke all on function public.admin_get_permissions(uuid) from public, anon;
grant execute on function public.admin_get_permissions(uuid) to authenticated;

create or replace function public.admin_set_permissions(
  p_user_id uuid,
  p_permissions text[]
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $func$
declare
  root_admin uuid := '35d265d9-12e6-497c-bf5d-4ef389a94bfb'::uuid;
  allowed text[] := array[
    'dashboard.view',
      'users.view','users.manage',
      'items.view','items.manage',
      'scans.view','scans.manage',
      'messages.view','messages.manage',
      'maintenance.view','maintenance.manage',
      'settings.view','settings.manage',
      'admins.view','admins.add','admins.remove','admins.permissions','admins.final'
  ];
  permission text;
begin
  if (select auth.uid()) <> root_admin then
    raise exception 'Not authorized';
  end if;

  if not exists (select 1 from public.admins where user_id = p_user_id) then
    raise exception 'Administrator not found';
  end if;

  if p_user_id = root_admin then
    return true;
  end if;

  foreach permission in array coalesce(p_permissions, array[]::text[]) loop
    if not (permission = any(allowed)) then
      raise exception 'Invalid permission';
    end if;
  end loop;

  delete from public.admin_permissions where user_id = p_user_id;

  insert into public.admin_permissions(user_id, permission_key)
  select p_user_id, permission
  from unnest(coalesce(p_permissions, array[]::text[])) as permission
  on conflict do nothing;

  return true;
end;
$func$;

revoke all on function public.admin_set_permissions(uuid, text[]) from public, anon;
grant execute on function public.admin_set_permissions(uuid, text[]) to authenticated;

-- Existing administrators keep their current Admin access after migration.
-- Granular restrictions are opt-in from the root administrator's management UI.
insert into public.admin_permissions(user_id, permission_key)
select a.user_id, permission
from public.admins a
cross join unnest(array[
  'dashboard.view','users.view','users.manage','items.view','items.manage',
  'scans.view','scans.manage','messages.view','messages.manage',
  'maintenance.view','maintenance.manage','settings.view','settings.manage',
  'admins.view','admins.add','admins.remove','admins.permissions','admins.final'
]) as permission
where a.user_id <> '35d265d9-12e6-497c-bf5d-4ef389a94bfb'::uuid
on conflict do nothing;
