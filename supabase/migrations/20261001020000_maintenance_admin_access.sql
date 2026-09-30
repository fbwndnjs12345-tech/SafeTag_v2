-- Allow the protected root administrator to choose which SafeTag administrators
-- may enter the full application while global maintenance mode is active.

create table if not exists public.maintenance_admin_access (
  user_id uuid primary key references public.admins(user_id) on delete cascade,
  allowed boolean not null default false,
  updated_at timestamptz not null default now(),
  updated_by uuid references public.users(id) on delete set null
);

alter table public.maintenance_admin_access enable row level security;
revoke all on table public.maintenance_admin_access from public, anon, authenticated;

insert into public.maintenance_admin_access(user_id, allowed)
select a.user_id, true
from public.admins a
where a.user_id = '35d265d9-12e6-497c-bf5d-4ef389a94bfb'::uuid
on conflict (user_id) do update set allowed = true;

insert into public.app_settings(key, value)
values ('maintenance_allow_admin_login', 'false')
on conflict (key) do nothing;

create or replace function public.get_maintenance_state()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  enabled boolean := false;
  message text := '';
  expected_end_at timestamptz := null;
  allow_qr boolean := true;
  allow_admin_login boolean := false;
  admin_access boolean := false;
begin
  select coalesce(value, 'false')::boolean into enabled
  from public.app_settings where key = 'maintenance_mode';

  select coalesce(value, '') into message
  from public.app_settings where key = 'maintenance_message';

  select nullif(value, '')::timestamptz into expected_end_at
  from public.app_settings where key = 'maintenance_expected_end_at';

  select coalesce(value, 'true')::boolean into allow_qr
  from public.app_settings where key = 'maintenance_allow_qr';

  select coalesce(value, 'false')::boolean into allow_admin_login
  from public.app_settings where key = 'maintenance_allow_admin_login';

  admin_access :=
    coalesce((select auth.uid() = '35d265d9-12e6-497c-bf5d-4ef389a94bfb'::uuid), false)
    or exists (
      select 1
      from public.maintenance_admin_access maa
      where maa.user_id = (select auth.uid())
        and maa.allowed = true
    );

  return jsonb_build_object(
    'enabled', coalesce(enabled, false),
    'message', coalesce(message, ''),
    'expected_end_at', expected_end_at,
    'allow_qr', coalesce(allow_qr, true),
    'allow_admin_login', coalesce(allow_admin_login, false),
    'admin_access', coalesce(admin_access, false)
  );
exception when others then
  return jsonb_build_object(
    'enabled', false,
    'message', '',
    'expected_end_at', null,
    'allow_qr', true,
    'allow_admin_login', false,
    'admin_access', false
  );
end;
$$;

create or replace function public.admin_get_maintenance_admin_access()
returns table (
  user_id uuid,
  email text,
  full_name text,
  is_final_admin boolean,
  allowed boolean
)
language sql
security definer
set search_path = ''
as $$
  select
    a.user_id,
    u.email,
    u.full_name,
    a.is_final_admin,
    case
      when a.user_id = '35d265d9-12e6-497c-bf5d-4ef389a94bfb'::uuid then true
      else coalesce(maa.allowed, false)
    end as allowed
  from public.admins a
  join public.users u on u.id = a.user_id
  left join public.maintenance_admin_access maa on maa.user_id = a.user_id
  where (select auth.uid()) = '35d265d9-12e6-497c-bf5d-4ef389a94bfb'::uuid
  order by a.created_at asc;
$$;

create or replace function public.admin_set_maintenance_admin_login(p_enabled boolean)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) <> '35d265d9-12e6-497c-bf5d-4ef389a94bfb'::uuid then
    raise exception 'Not authorized';
  end if;

  update public.app_settings
  set value = case when coalesce(p_enabled, false) then 'true' else 'false' end,
      updated_at = now(),
      updated_by = auth.uid()
  where key = 'maintenance_allow_admin_login';

  return coalesce(p_enabled, false);
end;
$$;

create or replace function public.admin_set_maintenance_admin_access(
  p_user_id uuid,
  p_allowed boolean
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) <> '35d265d9-12e6-497c-bf5d-4ef389a94bfb'::uuid then
    raise exception 'Not authorized';
  end if;

  if p_user_id is null or not exists (
    select 1 from public.admins where user_id = p_user_id
  ) then
    raise exception 'Administrator not found';
  end if;

  if p_user_id = '35d265d9-12e6-497c-bf5d-4ef389a94bfb'::uuid then
    update public.maintenance_admin_access
    set allowed = true, updated_at = now(), updated_by = auth.uid()
    where user_id = p_user_id;
    return true;
  end if;

  insert into public.maintenance_admin_access(user_id, allowed, updated_at, updated_by)
  values (p_user_id, coalesce(p_allowed, false), now(), auth.uid())
  on conflict (user_id) do update
    set allowed = excluded.allowed,
        updated_at = now(),
        updated_by = auth.uid();

  return coalesce(p_allowed, false);
end;
$$;

revoke all on function public.get_maintenance_state() from public;
grant execute on function public.get_maintenance_state() to anon, authenticated;

revoke all on function public.admin_get_maintenance_admin_access() from public, anon, authenticated;
grant execute on function public.admin_get_maintenance_admin_access() to authenticated;

revoke all on function public.admin_set_maintenance_admin_login(boolean) from public, anon, authenticated;
grant execute on function public.admin_set_maintenance_admin_login(boolean) to authenticated;

revoke all on function public.admin_set_maintenance_admin_access(uuid, boolean) from public, anon, authenticated;
grant execute on function public.admin_set_maintenance_admin_access(uuid, boolean) to authenticated;
