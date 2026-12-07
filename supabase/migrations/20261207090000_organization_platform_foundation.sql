-- SafeTag organization platform foundation.
-- Additive only: existing Personal users, items, scans, QR tokens and auth flows remain untouched.

begin;

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

create table if not exists public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 2 and 120),
  slug text not null unique,
  organization_type text not null check (organization_type in ('business', 'school')),
  status text not null default 'active' check (status in ('active', 'suspended', 'archived')),
  branding jsonb not null default '{}'::jsonb,
  settings jsonb not null default '{}'::jsonb,
  created_by uuid not null references public.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.organization_members (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid not null references public.users(id) on delete cascade,
  role text not null default 'member' check (role in ('owner', 'admin', 'manager', 'staff', 'member', 'viewer')),
  scope_type text not null default 'organization' check (scope_type in ('organization', 'location')),
  scope_location_id uuid,
  status text not null default 'active' check (status in ('invited', 'active', 'suspended', 'removed')),
  joined_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  unique (organization_id, user_id),
  check ((scope_type = 'organization' and scope_location_id is null) or scope_type = 'location')
);

create table if not exists public.organization_locations (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  parent_id uuid references public.organization_locations(id) on delete set null,
  location_type text not null check (location_type in ('site', 'campus', 'building', 'floor', 'zone', 'room', 'desk', 'other')),
  name text not null check (char_length(btrim(name)) between 1 and 120),
  description text,
  address text,
  is_active boolean not null default true,
  created_by uuid references public.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, organization_id)
);

alter table public.organization_members
  drop constraint if exists organization_members_scope_location_fkey;
alter table public.organization_members
  add constraint organization_members_scope_location_fkey
  foreign key (scope_location_id) references public.organization_locations(id) on delete set null;

create table if not exists public.organization_lost_found_items (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  location_id uuid references public.organization_locations(id) on delete set null,
  record_type text not null check (record_type in ('lost', 'found')),
  title text not null check (char_length(btrim(title)) between 1 and 160),
  description text,
  category text,
  color text,
  image_paths text[] not null default '{}',
  status text not null default 'reported' check (status in ('reported', 'found', 'stored', 'owner_verification', 'return_pending', 'returned', 'donated', 'disposed', 'cancelled')),
  storage_location text,
  reporter_id uuid references public.users(id) on delete set null,
  assigned_to uuid references public.users(id) on delete set null,
  owner_user_id uuid references public.users(id) on delete set null,
  found_at timestamptz,
  returned_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.organization_qr_codes (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  qr_type text not null check (qr_type in ('item', 'location')),
  item_id uuid references public.organization_lost_found_items(id) on delete cascade,
  location_id uuid references public.organization_locations(id) on delete cascade,
  token uuid not null unique default gen_random_uuid(),
  status text not null default 'active' check (status in ('active', 'disabled', 'retired')),
  created_by uuid references public.users(id) on delete set null,
  created_at timestamptz not null default now(),
  check ((qr_type = 'item' and item_id is not null and location_id is null) or (qr_type = 'location' and location_id is not null and item_id is null))
);

create table if not exists public.organization_tasks (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  item_id uuid references public.organization_lost_found_items(id) on delete cascade,
  task_type text not null check (task_type in ('new_report', 'return_request', 'owner_verification', 'overdue', 'handoff', 'other')),
  title text not null,
  description text,
  priority text not null default 'normal' check (priority in ('low', 'normal', 'high', 'urgent')),
  status text not null default 'open' check (status in ('open', 'in_progress', 'done', 'cancelled')),
  assigned_to uuid references public.users(id) on delete set null,
  due_at timestamptz,
  created_by uuid references public.users(id) on delete set null,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.organization_invites (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  email text,
  token_hash text not null unique,
  role text not null default 'member' check (role in ('admin', 'manager', 'staff', 'member', 'viewer')),
  scope_type text not null default 'organization' check (scope_type in ('organization', 'location')),
  scope_location_id uuid references public.organization_locations(id) on delete set null,
  expires_at timestamptz not null,
  accepted_at timestamptz,
  created_by uuid not null references public.users(id) on delete restrict,
  created_at timestamptz not null default now()
);

create table if not exists public.organization_audit_logs (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  actor_id uuid references public.users(id) on delete set null,
  action text not null,
  resource_type text not null,
  resource_id uuid,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists organization_members_user_idx on public.organization_members(user_id, status);
create index if not exists organization_members_org_role_idx on public.organization_members(organization_id, role, status);
create index if not exists organization_locations_org_parent_idx on public.organization_locations(organization_id, parent_id);
create index if not exists organization_lost_found_org_status_idx on public.organization_lost_found_items(organization_id, status, created_at desc);
create index if not exists organization_lost_found_location_idx on public.organization_lost_found_items(location_id);
create index if not exists organization_qr_org_idx on public.organization_qr_codes(organization_id, status);
create index if not exists organization_tasks_inbox_idx on public.organization_tasks(organization_id, status, priority, due_at);
create index if not exists organization_invites_org_idx on public.organization_invites(organization_id, expires_at);
create index if not exists organization_audit_org_created_idx on public.organization_audit_logs(organization_id, created_at desc);

drop trigger if exists set_organizations_updated_at on public.organizations;
create trigger set_organizations_updated_at before update on public.organizations
for each row execute function public.set_updated_at();
drop trigger if exists set_organization_locations_updated_at on public.organization_locations;
create trigger set_organization_locations_updated_at before update on public.organization_locations
for each row execute function public.set_updated_at();
drop trigger if exists set_organization_lost_found_updated_at on public.organization_lost_found_items;
create trigger set_organization_lost_found_updated_at before update on public.organization_lost_found_items
for each row execute function public.set_updated_at();
drop trigger if exists set_organization_tasks_updated_at on public.organization_tasks;
create trigger set_organization_tasks_updated_at before update on public.organization_tasks
for each row execute function public.set_updated_at();

create or replace function private.is_organization_member(p_organization_id uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.organization_members m
    where m.organization_id = p_organization_id
      and m.user_id = (select auth.uid())
      and m.status = 'active'
      and m.scope_type = 'organization'
  );
$$;

create or replace function private.has_organization_role(p_organization_id uuid, p_roles text[])
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.organization_members m
    where m.organization_id = p_organization_id
      and m.user_id = (select auth.uid())
      and m.status = 'active'
      and m.scope_type = 'organization'
      and m.role = any(p_roles)
  );
$$;

revoke all on function private.is_organization_member(uuid) from public, anon, service_role;
revoke all on function private.has_organization_role(uuid, text[]) from public, anon, service_role;
grant execute on function private.is_organization_member(uuid) to authenticated;
grant execute on function private.has_organization_role(uuid, text[]) to authenticated;

create or replace function private.create_organization(p_name text, p_organization_type text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_organization_id uuid;
  v_slug text;
begin
  if v_user_id is null then
    raise exception 'AUTHENTICATION_REQUIRED';
  end if;
  if p_organization_type not in ('business', 'school') then
    raise exception 'INVALID_ORGANIZATION_TYPE';
  end if;
  if p_name is null or char_length(btrim(p_name)) < 2 or char_length(btrim(p_name)) > 120 then
    raise exception 'INVALID_ORGANIZATION_NAME';
  end if;

  v_slug := trim(both '-' from regexp_replace(lower(btrim(p_name)), '[^a-z0-9]+', '-', 'g'));
  if v_slug = '' then
    v_slug := 'org';
  end if;
  v_slug := left(v_slug, 40) || '-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 8);

  insert into public.organizations(name, slug, organization_type, created_by)
  values (btrim(p_name), v_slug, p_organization_type, v_user_id)
  returning id into v_organization_id;

  insert into public.organization_members(organization_id, user_id, role, scope_type, status)
  values (v_organization_id, v_user_id, 'owner', 'organization', 'active');

  insert into public.organization_audit_logs(organization_id, actor_id, action, resource_type, resource_id, details)
  values (v_organization_id, v_user_id, 'organization.created', 'organization', v_organization_id,
    jsonb_build_object('organization_type', p_organization_type));

  return v_organization_id;
end;
$$;

revoke all on function private.create_organization(text, text) from public, anon, service_role;
grant execute on function private.create_organization(text, text) to authenticated;

-- PostgREST exposes public RPCs; this invoker wrapper delegates to the
-- guarded private SECURITY DEFINER function without exposing the private schema.
create or replace function public.create_organization(p_name text, p_organization_type text)
returns uuid
language sql
security invoker
set search_path = ''
as $$
  select private.create_organization(p_name, p_organization_type);
$$;
revoke all on function public.create_organization(text, text) from public, anon, service_role;
grant execute on function public.create_organization(text, text) to authenticated;

alter table public.organizations enable row level security;
alter table public.organization_members enable row level security;
alter table public.organization_locations enable row level security;
alter table public.organization_lost_found_items enable row level security;
alter table public.organization_qr_codes enable row level security;
alter table public.organization_tasks enable row level security;
alter table public.organization_invites enable row level security;
alter table public.organization_audit_logs enable row level security;

drop policy if exists organizations_member_select on public.organizations;
create policy organizations_member_select on public.organizations for select to authenticated
using (private.is_organization_member(id));
drop policy if exists organizations_admin_update on public.organizations;
create policy organizations_admin_update on public.organizations for update to authenticated
using (private.has_organization_role(id, array['owner','admin']))
with check (private.has_organization_role(id, array['owner','admin']));

drop policy if exists organization_members_visible on public.organization_members;
create policy organization_members_visible on public.organization_members for select to authenticated
using (user_id = (select auth.uid()) or private.has_organization_role(organization_id, array['owner','admin']));
drop policy if exists organization_members_admin_update on public.organization_members;
create policy organization_members_admin_update on public.organization_members for update to authenticated
using (role <> 'owner' and private.has_organization_role(organization_id, array['owner','admin']))
with check (role <> 'owner' and private.has_organization_role(organization_id, array['owner','admin']));

drop policy if exists organization_locations_member_select on public.organization_locations;
create policy organization_locations_member_select on public.organization_locations for select to authenticated
using (private.is_organization_member(organization_id));
drop policy if exists organization_locations_manager_insert on public.organization_locations;
create policy organization_locations_manager_insert on public.organization_locations for insert to authenticated
with check (private.has_organization_role(organization_id, array['owner','admin','manager']) and (created_by is null or created_by = (select auth.uid())));
drop policy if exists organization_locations_manager_update on public.organization_locations;
create policy organization_locations_manager_update on public.organization_locations for update to authenticated
using (private.has_organization_role(organization_id, array['owner','admin','manager']))
with check (private.has_organization_role(organization_id, array['owner','admin','manager']));
drop policy if exists organization_locations_manager_delete on public.organization_locations;
create policy organization_locations_manager_delete on public.organization_locations for delete to authenticated
using (private.has_organization_role(organization_id, array['owner','admin']));

drop policy if exists organization_lost_found_member_select on public.organization_lost_found_items;
create policy organization_lost_found_member_select on public.organization_lost_found_items for select to authenticated
using (private.is_organization_member(organization_id));
drop policy if exists organization_lost_found_member_insert on public.organization_lost_found_items;
create policy organization_lost_found_member_insert on public.organization_lost_found_items for insert to authenticated
with check (private.is_organization_member(organization_id) and (reporter_id is null or reporter_id = (select auth.uid())));
drop policy if exists organization_lost_found_staff_update on public.organization_lost_found_items;
create policy organization_lost_found_staff_update on public.organization_lost_found_items for update to authenticated
using (private.has_organization_role(organization_id, array['owner','admin','manager','staff']))
with check (private.has_organization_role(organization_id, array['owner','admin','manager','staff']));
drop policy if exists organization_lost_found_admin_delete on public.organization_lost_found_items;
create policy organization_lost_found_admin_delete on public.organization_lost_found_items for delete to authenticated
using (private.has_organization_role(organization_id, array['owner','admin']));

drop policy if exists organization_qr_member_select on public.organization_qr_codes;
create policy organization_qr_member_select on public.organization_qr_codes for select to authenticated
using (private.is_organization_member(organization_id));
drop policy if exists organization_qr_manager_insert on public.organization_qr_codes;
create policy organization_qr_manager_insert on public.organization_qr_codes for insert to authenticated
with check (private.has_organization_role(organization_id, array['owner','admin','manager']));
drop policy if exists organization_qr_manager_update on public.organization_qr_codes;
create policy organization_qr_manager_update on public.organization_qr_codes for update to authenticated
using (private.has_organization_role(organization_id, array['owner','admin','manager']))
with check (private.has_organization_role(organization_id, array['owner','admin','manager']));

drop policy if exists organization_tasks_member_select on public.organization_tasks;
create policy organization_tasks_member_select on public.organization_tasks for select to authenticated
using (private.is_organization_member(organization_id) and (assigned_to is null or assigned_to = (select auth.uid()) or private.has_organization_role(organization_id, array['owner','admin','manager','staff'])));
drop policy if exists organization_tasks_staff_insert on public.organization_tasks;
create policy organization_tasks_staff_insert on public.organization_tasks for insert to authenticated
with check (private.has_organization_role(organization_id, array['owner','admin','manager','staff']) and (created_by is null or created_by = (select auth.uid())));
drop policy if exists organization_tasks_staff_update on public.organization_tasks;
create policy organization_tasks_staff_update on public.organization_tasks for update to authenticated
using (private.has_organization_role(organization_id, array['owner','admin','manager','staff']))
with check (private.has_organization_role(organization_id, array['owner','admin','manager','staff']));

drop policy if exists organization_invites_admin_select on public.organization_invites;
create policy organization_invites_admin_select on public.organization_invites for select to authenticated
using (private.has_organization_role(organization_id, array['owner','admin','manager']));
drop policy if exists organization_invites_admin_insert on public.organization_invites;
create policy organization_invites_admin_insert on public.organization_invites for insert to authenticated
with check (private.has_organization_role(organization_id, array['owner','admin','manager']) and created_by = (select auth.uid()));
drop policy if exists organization_invites_admin_update on public.organization_invites;
create policy organization_invites_admin_update on public.organization_invites for update to authenticated
using (private.has_organization_role(organization_id, array['owner','admin','manager']))
with check (private.has_organization_role(organization_id, array['owner','admin','manager']));

drop policy if exists organization_audit_admin_select on public.organization_audit_logs;
create policy organization_audit_admin_select on public.organization_audit_logs for select to authenticated
using (private.has_organization_role(organization_id, array['owner','admin']));

revoke all on table public.organizations, public.organization_members, public.organization_locations, public.organization_lost_found_items, public.organization_qr_codes, public.organization_tasks, public.organization_invites, public.organization_audit_logs from anon;

grant select, update on public.organizations to authenticated;
grant select, update on public.organization_members to authenticated;
grant select, insert, update, delete on public.organization_locations to authenticated;
grant select, insert, update, delete on public.organization_lost_found_items to authenticated;
grant select, insert, update on public.organization_qr_codes to authenticated;
grant select, insert, update on public.organization_tasks to authenticated;
grant select, insert, update on public.organization_invites to authenticated;
grant select on public.organization_audit_logs to authenticated;

commit;
