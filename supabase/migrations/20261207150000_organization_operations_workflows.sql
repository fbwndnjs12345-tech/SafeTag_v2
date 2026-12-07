-- Complete organization workflows: scoped access, invitations, public QR intake,
-- return verification and handover, and privacy-redacted audit history.

begin;

alter table public.organization_lost_found_items
  add column if not exists reporter_name text,
  add column if not exists reporter_contact text;
alter table public.organization_tasks add column if not exists location_id uuid;

create table if not exists public.organization_return_requests (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  item_id uuid not null references public.organization_lost_found_items(id) on delete cascade,
  location_id uuid references public.organization_locations(id) on delete set null,
  requester_id uuid references public.users(id) on delete set null,
  claimant_name text not null,
  claimant_contact text not null,
  claim_message text,
  status text not null default 'pending' check(status in ('pending','approved','rejected','handed_over','cancelled')),
  review_note text,
  reviewed_by uuid references public.users(id) on delete set null,
  reviewed_at timestamptz,
  handover_note text,
  handed_over_by uuid references public.users(id) on delete set null,
  handed_over_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.organization_return_requests add column if not exists location_id uuid;
update public.organization_return_requests r set location_id=i.location_id
from public.organization_lost_found_items i where i.id=r.item_id and r.location_id is null;
create index if not exists organization_return_requests_org_status_idx on public.organization_return_requests(organization_id,status,created_at desc);
create index if not exists organization_return_requests_item_idx on public.organization_return_requests(item_id,created_at desc);

do $$ begin
 if not exists(select 1 from pg_constraint where conname='organization_items_id_org_unique') then
  alter table public.organization_lost_found_items add constraint organization_items_id_org_unique unique(id,organization_id);
 end if;
 if not exists(select 1 from pg_constraint where conname='organization_members_scope_location_org_fkey') then
  alter table public.organization_members add constraint organization_members_scope_location_org_fkey foreign key(scope_location_id,organization_id) references public.organization_locations(id,organization_id);
 end if;
 if not exists(select 1 from pg_constraint where conname='organization_locations_parent_org_fkey') then
  alter table public.organization_locations add constraint organization_locations_parent_org_fkey foreign key(parent_id,organization_id) references public.organization_locations(id,organization_id);
 end if;
 if not exists(select 1 from pg_constraint where conname='organization_items_location_org_fkey') then
  alter table public.organization_lost_found_items add constraint organization_items_location_org_fkey foreign key(location_id,organization_id) references public.organization_locations(id,organization_id);
 end if;
 if not exists(select 1 from pg_constraint where conname='organization_qr_item_org_fkey') then
  alter table public.organization_qr_codes add constraint organization_qr_item_org_fkey foreign key(item_id,organization_id) references public.organization_lost_found_items(id,organization_id);
 end if;
 if not exists(select 1 from pg_constraint where conname='organization_qr_location_org_fkey') then
  alter table public.organization_qr_codes add constraint organization_qr_location_org_fkey foreign key(location_id,organization_id) references public.organization_locations(id,organization_id);
 end if;
 if not exists(select 1 from pg_constraint where conname='organization_tasks_location_org_fkey') then
  alter table public.organization_tasks add constraint organization_tasks_location_org_fkey foreign key(location_id,organization_id) references public.organization_locations(id,organization_id);
 end if;
 if not exists(select 1 from pg_constraint where conname='organization_tasks_item_org_fkey') then
  alter table public.organization_tasks add constraint organization_tasks_item_org_fkey foreign key(item_id,organization_id) references public.organization_lost_found_items(id,organization_id);
 end if;
 if not exists(select 1 from pg_constraint where conname='organization_invite_location_org_fkey') then
  alter table public.organization_invites add constraint organization_invite_location_org_fkey foreign key(scope_location_id,organization_id) references public.organization_locations(id,organization_id);
 end if;
 if not exists(select 1 from pg_constraint where conname='organization_return_item_org_fkey') then
  alter table public.organization_return_requests add constraint organization_return_item_org_fkey foreign key(item_id,organization_id) references public.organization_lost_found_items(id,organization_id);
 end if;
end $$;

alter table public.organization_return_requests enable row level security;
drop policy if exists organization_return_requests_select on public.organization_return_requests;
create policy organization_return_requests_select on public.organization_return_requests for select to authenticated
using(requester_id=(select auth.uid()) or private.has_organization_role(organization_id,array['owner','admin','manager','staff']));
drop policy if exists organization_return_requests_insert on public.organization_return_requests;
create policy organization_return_requests_insert on public.organization_return_requests for insert to authenticated
with check(requester_id=(select auth.uid()) and private.is_organization_member(organization_id));
drop policy if exists organization_return_requests_update on public.organization_return_requests;
create policy organization_return_requests_update on public.organization_return_requests for update to authenticated
using(private.has_organization_role(organization_id,array['owner','admin','manager','staff']))
with check(private.has_organization_role(organization_id,array['owner','admin','manager','staff']));
grant select,insert,update on public.organization_return_requests to authenticated;
revoke all on public.organization_return_requests from anon;

create or replace function private.is_any_organization_member(p_organization_id uuid)
returns boolean language sql stable security definer set search_path=''
as $
 select exists(select 1 from public.organization_members m
  where m.organization_id=p_organization_id and m.user_id=(select auth.uid()) and m.status='active');
$;
revoke all on function private.is_any_organization_member(uuid) from public,anon,service_role;
grant execute on function private.is_any_organization_member(uuid) to authenticated;
drop policy if exists organizations_member_select on public.organizations;
create policy organizations_member_select on public.organizations for select to authenticated
using(private.is_any_organization_member(id));

create or replace function private.can_access_organization_location(p_organization_id uuid,p_location_id uuid)
returns boolean language sql stable security definer set search_path=''
as $$
 select exists(select 1 from public.organization_members m where m.organization_id=p_organization_id
  and m.user_id=(select auth.uid()) and m.status='active' and m.scope_type='organization')
 or (p_location_id is not null and exists(
  with recursive allowed_locations(id) as (
   select m.scope_location_id from public.organization_members m where m.organization_id=p_organization_id
    and m.user_id=(select auth.uid()) and m.status='active' and m.scope_type='location' and m.scope_location_id is not null
   union all
   select child.id from public.organization_locations child join allowed_locations parent on child.parent_id=parent.id
    where child.organization_id=p_organization_id and child.is_active=true
  ) select 1 from allowed_locations where id=p_location_id
 ));
$$;
create or replace function private.has_organization_role_at_location(p_organization_id uuid,p_location_id uuid,p_roles text[])
returns boolean language sql stable security definer set search_path=''
as $$
 select exists(select 1 from public.organization_members m where m.organization_id=p_organization_id
  and m.user_id=(select auth.uid()) and m.status='active' and m.scope_type='organization' and m.role=any(p_roles))
 or (p_location_id is not null and exists(
  with recursive permitted_locations(id) as (
   select m.scope_location_id from public.organization_members m where m.organization_id=p_organization_id
    and m.user_id=(select auth.uid()) and m.status='active' and m.scope_type='location' and m.role=any(p_roles)
   union all
   select child.id from public.organization_locations child join permitted_locations parent on child.parent_id=parent.id
    where child.organization_id=p_organization_id and child.is_active=true
  ) select 1 from permitted_locations where id=p_location_id
 ));
$$;
create or replace function private.can_manage_organization_location(p_organization_id uuid,p_location_id uuid)
returns boolean language sql stable security definer set search_path=''
as $$ select private.has_organization_role_at_location(p_organization_id,p_location_id,array['owner','admin','manager','staff']); $$;
revoke all on function private.can_access_organization_location(uuid,uuid) from public,anon,service_role;
revoke all on function private.has_organization_role_at_location(uuid,uuid,text[]) from public,anon,service_role;
revoke all on function private.can_manage_organization_location(uuid,uuid) from public,anon,service_role;
grant execute on function private.can_access_organization_location(uuid,uuid) to authenticated;
grant execute on function private.has_organization_role_at_location(uuid,uuid,text[]) to authenticated;
grant execute on function private.can_manage_organization_location(uuid,uuid) to authenticated;
grant usage on schema private to anon,authenticated;

drop policy if exists organization_locations_member_select on public.organization_locations;
create policy organization_locations_member_select on public.organization_locations for select to authenticated using(private.can_access_organization_location(organization_id,id));
drop policy if exists organization_locations_manager_insert on public.organization_locations;
create policy organization_locations_manager_insert on public.organization_locations for insert to authenticated
with check(private.can_manage_organization_location(organization_id,parent_id) and (created_by is null or created_by=(select auth.uid())));
drop policy if exists organization_locations_manager_update on public.organization_locations;
create policy organization_locations_manager_update on public.organization_locations for update to authenticated
using(private.can_manage_organization_location(organization_id,id)) with check(private.can_manage_organization_location(organization_id,id));
drop policy if exists organization_locations_manager_delete on public.organization_locations;
create policy organization_locations_manager_delete on public.organization_locations for delete to authenticated
using(private.has_organization_role(organization_id,array['owner','admin']));

drop policy if exists organization_lost_found_member_select on public.organization_lost_found_items;
create policy organization_lost_found_member_select on public.organization_lost_found_items for select to authenticated
using(private.can_access_organization_location(organization_id,location_id));
drop policy if exists organization_lost_found_member_insert on public.organization_lost_found_items;
create policy organization_lost_found_member_insert on public.organization_lost_found_items for insert to authenticated
with check(private.can_access_organization_location(organization_id,location_id) and (reporter_id is null or reporter_id=(select auth.uid())));
drop policy if exists organization_lost_found_staff_update on public.organization_lost_found_items;
create policy organization_lost_found_staff_update on public.organization_lost_found_items for update to authenticated
using(private.can_access_organization_location(organization_id,location_id) and private.has_organization_role_at_location(organization_id,location_id,array['owner','admin','manager','staff']))
with check(private.can_access_organization_location(organization_id,location_id) and private.has_organization_role_at_location(organization_id,location_id,array['owner','admin','manager','staff']));
drop policy if exists organization_lost_found_admin_delete on public.organization_lost_found_items;
create policy organization_lost_found_admin_delete on public.organization_lost_found_items for delete to authenticated
using(private.has_organization_role(organization_id,array['owner','admin']));

drop policy if exists organization_qr_member_select on public.organization_qr_codes;
create policy organization_qr_member_select on public.organization_qr_codes for select to authenticated
using((item_id is not null and exists(select 1 from public.organization_lost_found_items i where i.id=item_id and private.can_access_organization_location(organization_id,i.location_id)))
 or (location_id is not null and private.can_access_organization_location(organization_id,location_id)));
drop policy if exists organization_qr_manager_insert on public.organization_qr_codes;
create policy organization_qr_manager_insert on public.organization_qr_codes for insert to authenticated
with check(private.can_manage_organization_location(organization_id,coalesce(location_id,(select i.location_id from public.organization_lost_found_items i where i.id=item_id))));
drop policy if exists organization_qr_manager_update on public.organization_qr_codes;
create policy organization_qr_manager_update on public.organization_qr_codes for update to authenticated
using(private.can_manage_organization_location(organization_id,coalesce(location_id,(select i.location_id from public.organization_lost_found_items i where i.id=item_id))))
with check(private.can_manage_organization_location(organization_id,coalesce(location_id,(select i.location_id from public.organization_lost_found_items i where i.id=item_id))));

drop policy if exists organization_tasks_member_select on public.organization_tasks;
create policy organization_tasks_member_select on public.organization_tasks for select to authenticated
using((location_id is not null and private.can_access_organization_location(organization_id,location_id)) or (location_id is null and private.is_organization_member(organization_id)));
drop policy if exists organization_tasks_staff_insert on public.organization_tasks;
create policy organization_tasks_staff_insert on public.organization_tasks for insert to authenticated
with check(private.can_manage_organization_location(organization_id,location_id) and (created_by is null or created_by=(select auth.uid())));
drop policy if exists organization_tasks_staff_update on public.organization_tasks;
create policy organization_tasks_staff_update on public.organization_tasks for update to authenticated
using(private.can_manage_organization_location(organization_id,location_id)) with check(private.can_manage_organization_location(organization_id,location_id));

drop policy if exists organization_return_requests_select on public.organization_return_requests;
create policy organization_return_requests_select on public.organization_return_requests for select to authenticated
using(requester_id=(select auth.uid()) or (private.can_access_organization_location(organization_id,location_id) and private.has_organization_role_at_location(organization_id,location_id,array['owner','admin','manager','staff'])));
drop policy if exists organization_return_requests_insert on public.organization_return_requests;
create policy organization_return_requests_insert on public.organization_return_requests for insert to authenticated
with check(requester_id=(select auth.uid()) and private.can_access_organization_location(organization_id,location_id));
drop policy if exists organization_return_requests_update on public.organization_return_requests;
create policy organization_return_requests_update on public.organization_return_requests for update to authenticated
using(private.can_access_organization_location(organization_id,location_id) and private.has_organization_role_at_location(organization_id,location_id,array['owner','admin','manager','staff']))
with check(private.can_access_organization_location(organization_id,location_id) and private.has_organization_role_at_location(organization_id,location_id,array['owner','admin','manager','staff']));

drop policy if exists organization_members_admin_update on public.organization_members;
create policy organization_members_admin_update on public.organization_members for update to authenticated
using(role<>'owner' and private.has_organization_role(organization_id,array['owner','admin']))
with check(role<>'owner' and (role<>'admin' or private.has_organization_role(organization_id,array['owner'])));

drop policy if exists organization_invites_admin_select on public.organization_invites;
create policy organization_invites_admin_select on public.organization_invites for select to authenticated
using(private.has_organization_role(organization_id,array['owner','admin','manager']) or (scope_location_id is not null and private.can_manage_organization_location(organization_id,scope_location_id)));
drop policy if exists organization_invites_admin_insert on public.organization_invites;
create policy organization_invites_admin_insert on public.organization_invites for insert to authenticated
with check(private.can_manage_organization_location(organization_id,scope_location_id) and created_by=(select auth.uid()));
drop policy if exists organization_invites_admin_update on public.organization_invites;
create policy organization_invites_admin_update on public.organization_invites for update to authenticated
using(private.can_manage_organization_location(organization_id,scope_location_id))
with check(private.can_manage_organization_location(organization_id,scope_location_id));

create or replace function private.organization_audit_trigger()
returns trigger language plpgsql security definer set search_path=''
as $$
declare v_org_id uuid;v_id uuid;v_action text;v_details jsonb;v_before jsonb;v_after jsonb;
begin
 if TG_OP='DELETE' then v_org_id:=OLD.organization_id;v_id:=OLD.id;v_details:=to_jsonb(OLD);
 elsif TG_OP='INSERT' then v_org_id:=NEW.organization_id;v_id:=NEW.id;v_details:=to_jsonb(NEW);
 else v_org_id:=NEW.organization_id;v_id:=NEW.id;v_before:=to_jsonb(OLD);v_after:=to_jsonb(NEW);end if;
 v_action:=lower(TG_TABLE_NAME)||'.'||lower(TG_OP);
 if TG_OP='UPDATE' then
  v_details:=jsonb_build_object('before',v_before-'reporter_contact'-'reporter_name'-'claimant_contact'-'claimant_name'-'token_hash'-'email',
    'after',v_after-'reporter_contact'-'reporter_name'-'claimant_contact'-'claimant_name'-'token_hash'-'email');
 else v_details:=v_details-'reporter_contact'-'reporter_name'-'claimant_contact'-'claimant_name'-'token_hash'-'email';end if;
 insert into public.organization_audit_logs(organization_id,actor_id,action,resource_type,resource_id,details)
 values(v_org_id,(select auth.uid()),v_action,TG_TABLE_NAME,v_id,jsonb_build_object('record',v_details));
 if TG_OP='DELETE' then return OLD;end if;return NEW;
end $$;
revoke all on function private.organization_audit_trigger() from public,anon,authenticated,service_role;
drop trigger if exists organization_audit_locations on public.organization_locations;
create trigger organization_audit_locations after insert or update or delete on public.organization_locations for each row execute function private.organization_audit_trigger();
drop trigger if exists organization_audit_items on public.organization_lost_found_items;
create trigger organization_audit_items after insert or update or delete on public.organization_lost_found_items for each row execute function private.organization_audit_trigger();
drop trigger if exists organization_audit_tasks on public.organization_tasks;
create trigger organization_audit_tasks after insert or update or delete on public.organization_tasks for each row execute function private.organization_audit_trigger();
drop trigger if exists organization_audit_qr on public.organization_qr_codes;
create trigger organization_audit_qr after insert or update or delete on public.organization_qr_codes for each row execute function private.organization_audit_trigger();
drop trigger if exists organization_audit_members on public.organization_members;
create trigger organization_audit_members after insert or update or delete on public.organization_members for each row execute function private.organization_audit_trigger();
drop trigger if exists organization_audit_return_requests on public.organization_return_requests;
create trigger organization_audit_return_requests after insert or update or delete on public.organization_return_requests for each row execute function private.organization_audit_trigger();
drop trigger if exists organization_audit_invites on public.organization_invites;
create trigger organization_audit_invites after insert or update or delete on public.organization_invites for each row execute function private.organization_audit_trigger();

create or replace function private.enqueue_organization_item_task()
returns trigger language plpgsql security definer set search_path=''
as $
begin
 insert into public.organization_tasks(organization_id,item_id,location_id,task_type,title,description,priority,status,created_by)
 values(new.organization_id,new.id,new.location_id,'new_report',
  case when new.record_type='lost' then '분실 신고 확인: ' else '습득물 확인: ' end||new.title,
  nullif(new.description,''),'normal','open',new.reporter_id);
 return new;
end $;
revoke all on function private.enqueue_organization_item_task() from public,anon,authenticated,service_role;
drop trigger if exists organization_enqueue_item_task on public.organization_lost_found_items;
create trigger organization_enqueue_item_task after insert on public.organization_lost_found_items
for each row execute function private.enqueue_organization_item_task();

create or replace function private.enqueue_organization_return_task()
returns trigger language plpgsql security definer set search_path=''
as $
declare v_title text;
begin
 select title into v_title from public.organization_lost_found_items where id=new.item_id;
 insert into public.organization_tasks(organization_id,item_id,location_id,task_type,title,description,priority,status,created_by)
 values(new.organization_id,new.item_id,new.location_id,'return_request','반환 요청 검토: '||coalesce(v_title,'물품'),
  nullif(new.claim_message,''),'high','open',new.requester_id);
 return new;
end $;
revoke all on function private.enqueue_organization_return_task() from public,anon,authenticated,service_role;
drop trigger if exists organization_enqueue_return_task on public.organization_return_requests;
create trigger organization_enqueue_return_task after insert on public.organization_return_requests
for each row execute function private.enqueue_organization_return_task();

create or replace function private.complete_organization_return_tasks()
returns trigger language plpgsql security definer set search_path=''
as $
begin
 if new.status='handed_over' and old.status is distinct from new.status then
  update public.organization_tasks set status='done',completed_at=now()
   where organization_id=new.organization_id and item_id=new.item_id and task_type='return_request' and status<>'done';
 end if;
 return new;
end $;
revoke all on function private.complete_organization_return_tasks() from public,anon,authenticated,service_role;
drop trigger if exists organization_complete_return_tasks on public.organization_return_requests;
create trigger organization_complete_return_tasks after update of status on public.organization_return_requests
for each row execute function private.complete_organization_return_tasks();

create or replace function private.organization_audit_org_trigger()
returns trigger language plpgsql security definer set search_path=''
as $$
declare v_details jsonb;
begin
 if TG_OP='UPDATE' then v_details:=jsonb_build_object('before',to_jsonb(OLD)-'branding'-'settings','after',to_jsonb(NEW)-'branding'-'settings');
 else v_details:=to_jsonb(NEW)-'branding'-'settings';end if;
 insert into public.organization_audit_logs(organization_id,actor_id,action,resource_type,resource_id,details)
 values(NEW.id,(select auth.uid()),'organization.updated','organization',NEW.id,jsonb_build_object('record',v_details));
 return NEW;
end $$;
revoke all on function private.organization_audit_org_trigger() from public,anon,authenticated,service_role;
drop trigger if exists organization_audit_org on public.organizations;
create trigger organization_audit_org after update on public.organizations for each row execute function private.organization_audit_org_trigger();

create or replace function private.create_organization_invite(p_organization_id uuid,p_email text,p_role text,p_expires_in_days integer,p_scope_location_id uuid)
returns text language plpgsql security definer set search_path=''
as $$
declare v_uid uuid:=auth.uid();v_token text;
begin
 if v_uid is null then raise exception 'AUTHENTICATION_REQUIRED';end if;
 if p_role not in ('admin','manager','staff','member','viewer') then raise exception 'INVALID_INVITE_ROLE';end if;
 if p_role='admin' and not private.has_organization_role(p_organization_id,array['owner']) then raise exception 'OWNER_REQUIRED_TO_INVITE_ADMIN';end if;
 if p_scope_location_id is null then
  if not private.has_organization_role(p_organization_id,array['owner','admin','manager']) then raise exception 'ORGANIZATION_ADMIN_REQUIRED';end if;
 else
  if not private.can_manage_organization_location(p_organization_id,p_scope_location_id) then raise exception 'LOCATION_MANAGER_REQUIRED';end if;
  if not private.has_organization_role(p_organization_id,array['owner','admin']) and p_role in ('admin','manager') then raise exception 'INSUFFICIENT_ROLE';end if;
 end if;
 if p_email is not null and (length(btrim(p_email))>254 or position('@' in p_email)<2) then raise exception 'INVALID_EMAIL';end if;
 if p_expires_in_days<1 or p_expires_in_days>30 then raise exception 'INVALID_EXPIRY';end if;
 v_token:=encode(extensions.gen_random_bytes(32),'hex');
 insert into public.organization_invites(organization_id,email,token_hash,role,scope_type,scope_location_id,expires_at,created_by)
 values(p_organization_id,nullif(lower(btrim(p_email)),''),encode(extensions.digest(v_token,'sha256'),'hex'),p_role,
  case when p_scope_location_id is null then 'organization' else 'location' end,p_scope_location_id,now()+make_interval(days=>p_expires_in_days),v_uid);
 return v_token;
end $$;
revoke all on function private.create_organization_invite(uuid,text,text,integer,uuid) from public,anon,service_role;
grant execute on function private.create_organization_invite(uuid,text,text,integer,uuid) to authenticated;
drop function if exists public.organization_create_invite(uuid,text,text,integer);
drop function if exists private.create_organization_invite(uuid,text,text,integer);
create or replace function public.organization_create_invite(p_organization_id uuid,p_email text default null,p_role text default 'member',p_expires_in_days integer default 7,p_scope_location_id uuid default null)
returns text language sql security invoker set search_path=''
as $$ select private.create_organization_invite(p_organization_id,p_email,p_role,p_expires_in_days,p_scope_location_id); $$;
revoke all on function public.organization_create_invite(uuid,text,text,integer,uuid) from public,anon,service_role;
grant execute on function public.organization_create_invite(uuid,text,text,integer,uuid) to authenticated;

create or replace function private.accept_organization_invite(p_token text)
returns uuid language plpgsql security definer set search_path=''
as $$
declare v_uid uuid:=auth.uid();v_email text;v_invite public.organization_invites%rowtype;v_member_id uuid;
begin
 if v_uid is null then raise exception 'AUTHENTICATION_REQUIRED';end if;
 if p_token is null or length(p_token)<>64 then raise exception 'INVALID_INVITE';end if;
 select lower(email) into v_email from auth.users where id=v_uid;
 select * into v_invite from public.organization_invites where token_hash=encode(extensions.digest(p_token,'sha256'),'hex') for update;
 if not found then raise exception 'INVALID_INVITE';end if;
 if v_invite.accepted_at is not null then raise exception 'INVITE_ALREADY_USED';end if;
 if v_invite.expires_at<=now() then raise exception 'INVITE_EXPIRED';end if;
 if v_invite.email is not null and lower(v_invite.email)<>coalesce(v_email,'') then raise exception 'INVITE_EMAIL_MISMATCH';end if;
 select id into v_member_id from public.organization_members where organization_id=v_invite.organization_id and user_id=v_uid;
 if v_member_id is not null then
  update public.organization_members set role=v_invite.role,scope_type=v_invite.scope_type,scope_location_id=v_invite.scope_location_id,status='active',joined_at=now()
   where id=v_member_id and status<>'active';
  if not found then raise exception 'ALREADY_ORGANIZATION_MEMBER';end if;
 else
  insert into public.organization_members(organization_id,user_id,role,scope_type,scope_location_id,status)
  values(v_invite.organization_id,v_uid,v_invite.role,v_invite.scope_type,v_invite.scope_location_id,'active');
 end if;
 update public.organization_invites set accepted_at=now() where id=v_invite.id;
 insert into public.organization_audit_logs(organization_id,actor_id,action,resource_type,resource_id,details)
 values(v_invite.organization_id,v_uid,'invite.accepted','organization_member',v_member_id,jsonb_build_object('role',v_invite.role));
 return v_invite.organization_id;
end $$;
revoke all on function private.accept_organization_invite(text) from public,anon,service_role;
grant execute on function private.accept_organization_invite(text) to authenticated;
create or replace function public.organization_accept_invite(p_token text)
returns uuid language sql security invoker set search_path=''
as $$ select private.accept_organization_invite(p_token); $$;
revoke all on function public.organization_accept_invite(text) from public,anon,service_role;
grant execute on function public.organization_accept_invite(text) to authenticated;

create or replace function private.organization_scan_qr(p_token uuid)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare v_qr public.organization_qr_codes%rowtype;v_org public.organizations%rowtype;v_item public.organization_lost_found_items%rowtype;v_location public.organization_locations%rowtype;
begin
 select * into v_qr from public.organization_qr_codes where token=p_token and status='active';if not found then raise exception 'QR_NOT_FOUND';end if;
 select * into v_org from public.organizations where id=v_qr.organization_id and status='active';if not found then raise exception 'ORGANIZATION_NOT_AVAILABLE';end if;
 if v_qr.qr_type='item' then
  select * into v_item from public.organization_lost_found_items where id=v_qr.item_id and organization_id=v_qr.organization_id;if not found then raise exception 'ITEM_NOT_FOUND';end if;
  return jsonb_build_object('organization_id',v_org.id,'organization_name',v_org.name,'organization_type',v_org.organization_type,'qr_type','item',
   'item',jsonb_build_object('id',v_item.id,'title',v_item.title,'category',v_item.category,'description',v_item.description,'color',v_item.color,'status',v_item.status,'created_at',v_item.created_at));
 end if;
 select * into v_location from public.organization_locations where id=v_qr.location_id and organization_id=v_qr.organization_id and is_active=true;if not found then raise exception 'LOCATION_NOT_FOUND';end if;
 return jsonb_build_object('organization_id',v_org.id,'organization_name',v_org.name,'organization_type',v_org.organization_type,'qr_type','location',
  'location',jsonb_build_object('id',v_location.id,'name',v_location.name,'location_type',v_location.location_type,'address',v_location.address,'description',v_location.description));
end $$;
revoke all on function private.organization_scan_qr(uuid) from public;
grant execute on function private.organization_scan_qr(uuid) to anon,authenticated;
create or replace function public.organization_scan_qr(p_token uuid)
returns jsonb language sql security invoker set search_path=''
as $$ select private.organization_scan_qr(p_token); $$;
revoke all on function public.organization_scan_qr(uuid) from public;
grant execute on function public.organization_scan_qr(uuid) to anon,authenticated;

create or replace function private.organization_submit_found_item(p_token uuid,p_title text,p_description text,p_category text,p_reporter_name text,p_reporter_contact text)
returns uuid language plpgsql security definer set search_path=''
as $$
declare v_qr public.organization_qr_codes%rowtype;v_org public.organizations%rowtype;v_location public.organization_locations%rowtype;v_item_id uuid;
begin
 if p_title is null or length(btrim(p_title))<2 or length(btrim(p_title))>120 then raise exception 'INVALID_ITEM_TITLE';end if;
 if p_reporter_name is null or length(btrim(p_reporter_name))<1 or length(btrim(p_reporter_name))>80 then raise exception 'INVALID_REPORTER_NAME';end if;
 if p_reporter_contact is null or length(btrim(p_reporter_contact))<4 or length(btrim(p_reporter_contact))>120 then raise exception 'INVALID_REPORTER_CONTACT';end if;
 select * into v_qr from public.organization_qr_codes where token=p_token and qr_type='location' and status='active';if not found then raise exception 'LOCATION_QR_NOT_FOUND';end if;
 select * into v_org from public.organizations where id=v_qr.organization_id and status='active';if not found then raise exception 'ORGANIZATION_NOT_AVAILABLE';end if;
 select * into v_location from public.organization_locations where id=v_qr.location_id and organization_id=v_qr.organization_id and is_active=true;if not found then raise exception 'LOCATION_NOT_FOUND';end if;
 insert into public.organization_lost_found_items(organization_id,location_id,record_type,title,description,category,status,storage_location,reporter_name,reporter_contact,found_at)
 values(v_qr.organization_id,v_location.id,'found',btrim(p_title),nullif(btrim(p_description),''),nullif(btrim(p_category),''),'found',v_location.name,btrim(p_reporter_name),btrim(p_reporter_contact),now())
 returning id into v_item_id;return v_item_id;
end $$;
revoke all on function private.organization_submit_found_item(uuid,text,text,text,text,text) from public;
grant execute on function private.organization_submit_found_item(uuid,text,text,text,text,text) to anon,authenticated;
create or replace function public.organization_submit_found_item(p_token uuid,p_title text,p_description text,p_category text,p_reporter_name text,p_reporter_contact text)
returns uuid language sql security invoker set search_path=''
as $$ select private.organization_submit_found_item(p_token,p_title,p_description,p_category,p_reporter_name,p_reporter_contact); $$;
revoke all on function public.organization_submit_found_item(uuid,text,text,text,text,text) from public;
grant execute on function public.organization_submit_found_item(uuid,text,text,text,text,text) to anon,authenticated;

create or replace function private.organization_submit_return_request(p_token uuid,p_claimant_name text,p_claimant_contact text,p_claim_message text)
returns uuid language plpgsql security definer set search_path=''
as $$
declare v_qr public.organization_qr_codes%rowtype;v_item public.organization_lost_found_items%rowtype;v_request_id uuid;
begin
 if p_claimant_name is null or length(btrim(p_claimant_name))<1 or length(btrim(p_claimant_name))>80 then raise exception 'INVALID_CLAIMANT_NAME';end if;
 if p_claimant_contact is null or length(btrim(p_claimant_contact))<4 or length(btrim(p_claimant_contact))>120 then raise exception 'INVALID_CLAIMANT_CONTACT';end if;
 select * into v_qr from public.organization_qr_codes where token=p_token and qr_type='item' and status='active';if not found then raise exception 'ITEM_QR_NOT_FOUND';end if;
 select * into v_item from public.organization_lost_found_items where id=v_qr.item_id and organization_id=v_qr.organization_id;if not found then raise exception 'ITEM_NOT_FOUND';end if;
 if v_item.status in ('returned','donated','disposed','cancelled') then raise exception 'ITEM_NOT_CLAIMABLE';end if;
 insert into public.organization_return_requests(organization_id,item_id,location_id,requester_id,claimant_name,claimant_contact,claim_message)
 values(v_item.organization_id,v_item.id,v_item.location_id,auth.uid(),btrim(p_claimant_name),btrim(p_claimant_contact),nullif(btrim(p_claim_message),'')) returning id into v_request_id;
 update public.organization_lost_found_items set status='return_pending' where id=v_item.id and status not in ('returned','donated','disposed','cancelled');return v_request_id;
end $$;
revoke all on function private.organization_submit_return_request(uuid,text,text,text) from public;
grant execute on function private.organization_submit_return_request(uuid,text,text,text) to anon,authenticated;
create or replace function public.organization_submit_return_request(p_token uuid,p_claimant_name text,p_claimant_contact text,p_claim_message text)
returns uuid language sql security invoker set search_path=''
as $$ select private.organization_submit_return_request(p_token,p_claimant_name,p_claimant_contact,p_claim_message); $$;
revoke all on function public.organization_submit_return_request(uuid,text,text,text) from public;
grant execute on function public.organization_submit_return_request(uuid,text,text,text) to anon,authenticated;

create or replace function private.organization_review_return_request(p_request_id uuid,p_decision text,p_note text default null)
returns void language plpgsql security definer set search_path=''
as $$
declare v_request public.organization_return_requests%rowtype;
begin
 if auth.uid() is null then raise exception 'AUTHENTICATION_REQUIRED';end if;
 select * into v_request from public.organization_return_requests where id=p_request_id for update;if not found then raise exception 'REQUEST_NOT_FOUND';end if;
 if not private.has_organization_role_at_location(v_request.organization_id,v_request.location_id,array['owner','admin','manager','staff']) then raise exception 'FORBIDDEN';end if;
 if v_request.status<>'pending' then raise exception 'REQUEST_ALREADY_REVIEWED';end if;
 if p_decision not in ('approved','rejected') then raise exception 'INVALID_DECISION';end if;
 update public.organization_return_requests set status=p_decision,review_note=nullif(btrim(p_note),''),reviewed_by=auth.uid(),reviewed_at=now() where id=p_request_id;
 if p_decision='approved' then update public.organization_lost_found_items set status='owner_verification' where id=v_request.item_id;
 else update public.organization_lost_found_items set status='found' where id=v_request.item_id and status='return_pending';end if;
end $$;
revoke all on function private.organization_review_return_request(uuid,text,text) from public;
grant execute on function private.organization_review_return_request(uuid,text,text) to authenticated;
create or replace function public.organization_review_return_request(p_request_id uuid,p_decision text,p_note text default null)
returns void language sql security invoker set search_path=''
as $$ select private.organization_review_return_request(p_request_id,p_decision,p_note); $$;
revoke all on function public.organization_review_return_request(uuid,text,text) from public;
grant execute on function public.organization_review_return_request(uuid,text,text) to authenticated;

create or replace function private.organization_complete_handover(p_request_id uuid,p_note text default null)
returns void language plpgsql security definer set search_path=''
as $$
declare v_request public.organization_return_requests%rowtype;
begin
 if auth.uid() is null then raise exception 'AUTHENTICATION_REQUIRED';end if;
 select * into v_request from public.organization_return_requests where id=p_request_id for update;if not found then raise exception 'REQUEST_NOT_FOUND';end if;
 if not private.has_organization_role_at_location(v_request.organization_id,v_request.location_id,array['owner','admin','manager','staff']) then raise exception 'FORBIDDEN';end if;
 if v_request.status<>'approved' then raise exception 'REQUEST_NOT_APPROVED';end if;
 update public.organization_return_requests set status='handed_over',handover_note=nullif(btrim(p_note),''),handed_over_by=auth.uid(),handed_over_at=now() where id=p_request_id;
 update public.organization_lost_found_items set status='returned',returned_at=now() where id=v_request.item_id;
end $$;
revoke all on function private.organization_complete_handover(uuid,text) from public;
grant execute on function private.organization_complete_handover(uuid,text) to authenticated;
create or replace function public.organization_complete_handover(p_request_id uuid,p_note text default null)
returns void language sql security invoker set search_path=''
as $$ select private.organization_complete_handover(p_request_id,p_note); $$;
revoke all on function public.organization_complete_handover(uuid,text) from public;
grant execute on function public.organization_complete_handover(uuid,text) to authenticated;

create or replace function private.organization_cancel_return_request(p_request_id uuid)
returns void language plpgsql security definer set search_path=''
as $$
declare v_request public.organization_return_requests%rowtype;
begin
 if auth.uid() is null then raise exception 'AUTHENTICATION_REQUIRED';end if;
 select * into v_request from public.organization_return_requests where id=p_request_id for update;if not found then raise exception 'REQUEST_NOT_FOUND';end if;
 if v_request.requester_id is distinct from auth.uid() then raise exception 'FORBIDDEN';end if;
 if v_request.status<>'pending' then raise exception 'REQUEST_NOT_CANCELLABLE';end if;
 update public.organization_return_requests set status='cancelled' where id=p_request_id;
 update public.organization_lost_found_items set status='found' where id=v_request.item_id and status='return_pending';
end $$;
revoke all on function private.organization_cancel_return_request(uuid) from public;
grant execute on function private.organization_cancel_return_request(uuid) to authenticated;
create or replace function public.organization_cancel_return_request(p_request_id uuid)
returns void language sql security invoker set search_path=''
as $$ select private.organization_cancel_return_request(p_request_id); $$;
revoke all on function public.organization_cancel_return_request(uuid) from public;
grant execute on function public.organization_cancel_return_request(uuid) to authenticated;

drop trigger if exists set_organization_return_requests_updated_at on public.organization_return_requests;
create trigger set_organization_return_requests_updated_at before update on public.organization_return_requests for each row execute function public.set_updated_at();

commit;
