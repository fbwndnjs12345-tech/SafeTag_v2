begin;

-- Keep membership and invitation writes behind narrow, audited RPCs.
drop policy if exists organization_members_admin_update on public.organization_members;
drop policy if exists organization_invites_admin_update on public.organization_invites;

revoke insert,update,delete on public.organization_members from public,anon,authenticated;
grant select on public.organization_members to authenticated;
revoke insert,update,delete on public.organization_invites from public,anon,authenticated;
grant select on public.organization_invites to authenticated;

create or replace function private.update_organization_member_role(p_member_id uuid,p_role text)
returns void language plpgsql security definer set search_path=''
as $$
declare v_member public.organization_members%rowtype;
begin
 if auth.uid() is null then raise exception 'AUTHENTICATION_REQUIRED';end if;
 if p_role not in ('admin','manager','staff','member','viewer') then raise exception 'INVALID_ROLE';end if;
 select * into v_member from public.organization_members where id=p_member_id for update;
 if not found then raise exception 'MEMBER_NOT_FOUND';end if;
 if v_member.role='owner' then raise exception 'OWNER_ROLE_IMMUTABLE';end if;
 if v_member.user_id=auth.uid() then raise exception 'CANNOT_CHANGE_OWN_ROLE';end if;
 if not private.has_organization_role(v_member.organization_id,array['owner','admin']) then raise exception 'FORBIDDEN';end if;
 if p_role='admin' and not private.has_organization_role(v_member.organization_id,array['owner']) then raise exception 'OWNER_REQUIRED_TO_ASSIGN_ADMIN';end if;
 update public.organization_members set role=p_role where id=p_member_id;
end $$;
revoke all on function private.update_organization_member_role(uuid,text) from public,anon,service_role;
grant execute on function private.update_organization_member_role(uuid,text) to authenticated;
create or replace function public.organization_update_member_role(p_member_id uuid,p_role text)
returns void language sql security invoker set search_path=''
as $$ select private.update_organization_member_role(p_member_id,p_role); $$;
revoke all on function public.organization_update_member_role(uuid,text) from public,anon,service_role;
grant execute on function public.organization_update_member_role(uuid,text) to authenticated;

create or replace function private.set_organization_member_status(p_member_id uuid,p_status text)
returns void language plpgsql security definer set search_path=''
as $$
declare v_member public.organization_members%rowtype;
begin
 if auth.uid() is null then raise exception 'AUTHENTICATION_REQUIRED';end if;
 if p_status not in ('active','suspended','removed') then raise exception 'INVALID_MEMBER_STATUS';end if;
 select * into v_member from public.organization_members where id=p_member_id for update;
 if not found then raise exception 'MEMBER_NOT_FOUND';end if;
 if v_member.role='owner' then raise exception 'OWNER_STATUS_IMMUTABLE';end if;
 if v_member.user_id=auth.uid() then raise exception 'CANNOT_CHANGE_OWN_STATUS';end if;
 if not private.has_organization_role(v_member.organization_id,array['owner','admin']) then raise exception 'FORBIDDEN';end if;
 update public.organization_members set status=p_status where id=p_member_id;
end $$;
revoke all on function private.set_organization_member_status(uuid,text) from public,anon,service_role;
grant execute on function private.set_organization_member_status(uuid,text) to authenticated;
create or replace function public.organization_set_member_status(p_member_id uuid,p_status text)
returns void language sql security invoker set search_path=''
as $$ select private.set_organization_member_status(p_member_id,p_status); $$;
revoke all on function public.organization_set_member_status(uuid,text) from public,anon,service_role;
grant execute on function public.organization_set_member_status(uuid,text) to authenticated;

create or replace function private.revoke_organization_invite(p_invite_id uuid)
returns void language plpgsql security definer set search_path=''
as $$
declare v_invite public.organization_invites%rowtype;
begin
 if auth.uid() is null then raise exception 'AUTHENTICATION_REQUIRED';end if;
 select * into v_invite from public.organization_invites where id=p_invite_id for update;
 if not found then raise exception 'INVITE_NOT_FOUND';end if;
 if v_invite.accepted_at is not null then raise exception 'INVITE_ALREADY_ACCEPTED';end if;
 if v_invite.scope_location_id is null then
  if not private.has_organization_role(v_invite.organization_id,array['owner','admin','manager']) then raise exception 'FORBIDDEN';end if;
 else
  if not private.has_organization_role_at_location(v_invite.organization_id,v_invite.scope_location_id,array['owner','admin','manager']) then raise exception 'FORBIDDEN';end if;
 end if;
 update public.organization_invites set expires_at=now() where id=p_invite_id;
end $$;
revoke all on function private.revoke_organization_invite(uuid) from public,anon,service_role;
grant execute on function private.revoke_organization_invite(uuid) to authenticated;
create or replace function public.organization_revoke_invite(p_invite_id uuid)
returns void language sql security invoker set search_path=''
as $$ select private.revoke_organization_invite(p_invite_id); $$;
revoke all on function public.organization_revoke_invite(uuid) from public,anon,service_role;
grant execute on function public.organization_revoke_invite(uuid) to authenticated;

-- Column-level grants prevent tenant IDs, QR tokens and audit identity from being rewritten.
revoke insert,update,delete on public.organizations from public,anon,authenticated;
grant select on public.organizations to authenticated;
grant update(name,branding,settings) on public.organizations to authenticated;

revoke insert,update,delete on public.organization_locations from public,anon,authenticated;
grant select on public.organization_locations to authenticated;
grant insert(organization_id,parent_id,location_type,name,description,address,created_by) on public.organization_locations to authenticated;
grant update(parent_id,location_type,name,description,address,is_active) on public.organization_locations to authenticated;

revoke insert,update,delete on public.organization_lost_found_items from public,anon,authenticated;
grant select on public.organization_lost_found_items to authenticated;
grant insert(organization_id,location_id,record_type,title,description,category,color,image_paths,status,storage_location,reporter_id,assigned_to,owner_user_id,found_at) on public.organization_lost_found_items to authenticated;
grant update(location_id,title,description,category,color,image_paths,status,storage_location,assigned_to) on public.organization_lost_found_items to authenticated;

revoke insert,update,delete on public.organization_qr_codes from public,anon,authenticated;
grant select on public.organization_qr_codes to authenticated;
grant insert(organization_id,qr_type,item_id,location_id,created_by) on public.organization_qr_codes to authenticated;
grant update(status) on public.organization_qr_codes to authenticated;

revoke insert,update,delete on public.organization_tasks from public,anon,authenticated;
grant select on public.organization_tasks to authenticated;
grant insert(organization_id,item_id,location_id,task_type,title,description,priority,status,assigned_to,due_at,created_by) on public.organization_tasks to authenticated;
grant update(title,description,priority,status,assigned_to,due_at,completed_at,location_id) on public.organization_tasks to authenticated;

drop policy if exists organization_locations_manager_update on public.organization_locations;
create policy organization_locations_manager_update on public.organization_locations for update to authenticated
using(private.can_manage_organization_location(organization_id,id))
with check(private.can_manage_organization_location(organization_id,id)
 and ((parent_id is null and private.has_organization_role(organization_id,array['owner','admin']))
   or (parent_id is not null and private.can_manage_organization_location(organization_id,parent_id))));

drop policy if exists organization_lost_found_staff_insert on public.organization_lost_found_items;
create policy organization_lost_found_staff_insert on public.organization_lost_found_items for insert to authenticated
with check(private.can_access_organization_location(organization_id,location_id)
 and (reporter_id is null or reporter_id=(select auth.uid()))
 and status not in ('owner_verification','return_pending','returned')
 and (assigned_to is null or exists(select 1 from public.organization_members m where m.organization_id=organization_id and m.user_id=assigned_to and m.status='active')));

drop policy if exists organization_lost_found_staff_update on public.organization_lost_found_items;
create policy organization_lost_found_staff_update on public.organization_lost_found_items for update to authenticated
using(private.can_access_organization_location(organization_id,location_id)
 and private.has_organization_role_at_location(organization_id,location_id,array['owner','admin','manager','staff']))
with check(private.can_access_organization_location(organization_id,location_id)
 and private.has_organization_role_at_location(organization_id,location_id,array['owner','admin','manager','staff'])
 and status not in ('owner_verification','return_pending','returned')
 and (assigned_to is null or exists(select 1 from public.organization_members m where m.organization_id=organization_id and m.user_id=assigned_to and m.status='active')));

drop policy if exists organization_tasks_staff_insert on public.organization_tasks;
create policy organization_tasks_staff_insert on public.organization_tasks for insert to authenticated
with check(private.can_manage_organization_location(organization_id,location_id)
 and (created_by is null or created_by=(select auth.uid()))
 and (assigned_to is null or exists(select 1 from public.organization_members m where m.organization_id=organization_id and m.user_id=assigned_to and m.status='active')));
drop policy if exists organization_tasks_staff_update on public.organization_tasks;
create policy organization_tasks_staff_update on public.organization_tasks for update to authenticated
using(private.can_manage_organization_location(organization_id,location_id))
with check(private.can_manage_organization_location(organization_id,location_id)
 and (assigned_to is null or exists(select 1 from public.organization_members m where m.organization_id=organization_id and m.user_id=assigned_to and m.status='active')));

commit;