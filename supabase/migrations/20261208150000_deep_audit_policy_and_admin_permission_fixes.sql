begin;

-- Fix tenant-scoped assignment checks. Unqualified organization_id previously
-- resolved to the inner organization_members alias, making the comparison tautological.
drop policy if exists organization_lost_found_member_insert on public.organization_lost_found_items;
create policy organization_lost_found_member_insert on public.organization_lost_found_items
for insert to authenticated
with check (
  private.can_access_organization_location(organization_id,location_id)
  and (reporter_id is null or reporter_id=(select auth.uid()))
  and status not in ('owner_verification','return_pending','returned')
  and (
    assigned_to is null
    or exists (
      select 1 from public.organization_members m
      where m.organization_id=organization_lost_found_items.organization_id
        and m.user_id=organization_lost_found_items.assigned_to
        and m.status='active'
    )
  )
);

drop policy if exists organization_lost_found_staff_update on public.organization_lost_found_items;
create policy organization_lost_found_staff_update on public.organization_lost_found_items
for update to authenticated
using (
  private.can_access_organization_location(organization_id,location_id)
  and private.has_organization_role_at_location(organization_id,location_id,array['owner','admin','manager','staff'])
)
with check (
  private.can_access_organization_location(organization_id,location_id)
  and private.has_organization_role_at_location(organization_id,location_id,array['owner','admin','manager','staff'])
  and status not in ('owner_verification','return_pending','returned')
  and (
    assigned_to is null
    or exists (
      select 1 from public.organization_members m
      where m.organization_id=organization_lost_found_items.organization_id
        and m.user_id=organization_lost_found_items.assigned_to
        and m.status='active'
    )
  )
);

drop policy if exists organization_tasks_staff_insert on public.organization_tasks;
create policy organization_tasks_staff_insert on public.organization_tasks
for insert to authenticated
with check (
  private.can_manage_organization_location(organization_id,location_id)
  and (created_by is null or created_by=(select auth.uid()))
  and (
    assigned_to is null
    or exists (
      select 1 from public.organization_members m
      where m.organization_id=organization_tasks.organization_id
        and m.user_id=organization_tasks.assigned_to
        and m.status='active'
    )
  )
);

drop policy if exists organization_tasks_staff_update on public.organization_tasks;
create policy organization_tasks_staff_update on public.organization_tasks
for update to authenticated
using (private.can_manage_organization_location(organization_id,location_id))
with check (
  private.can_manage_organization_location(organization_id,location_id)
  and (
    assigned_to is null
    or exists (
      select 1 from public.organization_members m
      where m.organization_id=organization_tasks.organization_id
        and m.user_id=organization_tasks.assigned_to
        and m.status='active'
    )
  )
);

-- Qualify both sides of the location-scoped manager check.
drop policy if exists organization_locations_manager_update on public.organization_locations;
create policy organization_locations_manager_update on public.organization_locations
for update to authenticated
using (private.can_manage_organization_location(organization_id,id))
with check (
  private.can_manage_organization_location(organization_id,id)
  and (
    (
      parent_id is null
      and (
        private.has_organization_role(organization_id,array['owner','admin'])
        or exists (
          select 1 from public.organization_members m
          where m.organization_id=organization_locations.organization_id
            and m.user_id=(select auth.uid())
            and m.scope_type='location'
            and m.scope_location_id=organization_locations.id
            and m.status='active'
            and m.role in ('manager','staff')
        )
      )
    )
    or (parent_id is not null and private.can_manage_organization_location(organization_id,parent_id))
  )
);

-- Enforce granular admin permissions in the database, not only in UI routes.
create or replace function public.admin_set_user_active(p_user_id uuid,p_is_active boolean)
returns boolean
language plpgsql security definer set search_path=''
as $function$
begin
  if not public.is_safetag_admin() or not public.admin_has_permission('users.manage') then
    raise exception 'Not authorized';
  end if;
  if p_user_id is null or p_is_active is null then raise exception 'Invalid user status'; end if;
  if p_user_id=(select auth.uid()) then raise exception 'Administrators cannot change their own account status'; end if;
  if exists(select 1 from public.admins where user_id=p_user_id) then raise exception 'Administrator accounts cannot be changed here'; end if;

  update public.users set is_active=p_is_active,updated_at=now() where id=p_user_id;
  if not found then raise exception 'User not found'; end if;

  perform public.admin_log_action(
    'user.status_change','user',p_user_id::text,
    case when p_is_active then '계정 정지 해제' else '계정 일시 정지' end,
    jsonb_build_object('is_active',p_is_active)
  );
  return true;
end;
$function$;

create or replace function public.admin_update_user_item_limit(p_user_id uuid,p_item_limit integer)
returns public.users
language plpgsql security definer set search_path=''
as $function$
declare result public.users;
begin
  if not public.is_safetag_admin() or not public.admin_has_permission('users.manage') then
    raise exception 'Not authorized';
  end if;
  if p_user_id is null or p_item_limit is null or p_item_limit<1 or p_item_limit>1000 or p_item_limit<>trunc(p_item_limit) then
    raise exception 'Invalid item limit';
  end if;

  update public.users set item_limit=p_item_limit,updated_at=now()
  where id=p_user_id returning * into result;
  if result.id is null then raise exception 'User not found'; end if;

  perform public.admin_log_action(
    'user.item_limit_change','user',p_user_id::text,
    '등록 한도를 '||p_item_limit::text||'개로 변경',
    jsonb_build_object('item_limit',p_item_limit)
  );
  return result;
end;
$function$;

create or replace function public.admin_update_app_version(p_version text)
returns public.app_settings
language plpgsql security definer set search_path=''
as $function$
declare result public.app_settings; normalized text:=btrim(p_version);
begin
  if not public.is_safetag_admin() or not public.admin_has_permission('settings.manage') then
    raise exception 'Not authorized';
  end if;
  if normalized='' or length(normalized)>32 then raise exception 'Invalid app version'; end if;

  update public.app_settings
  set value=normalized,updated_at=now(),updated_by=auth.uid()
  where key='app_version' returning * into result;
  if result.key is null then raise exception 'App version setting not found'; end if;

  perform public.admin_log_action(
    'settings.app_version_update','settings','app_version',
    '앱 버전을 '||normalized||'로 변경',
    jsonb_build_object('version',normalized)
  );
  return result;
end;
$function$;

create or replace function public.admin_search_users(p_search text default '',p_limit integer default 10)
returns table(user_id uuid,email text,full_name text,avatar_url text,is_active boolean)
language sql security definer set search_path='' stable
as $function$
  select u.id,u.email,u.full_name,u.avatar_url,u.is_active
  from public.users u
  where public.is_safetag_admin()
    and public.admin_has_permission('admins.add')
    and not exists(select 1 from public.admins a where a.user_id=u.id)
    and nullif(trim(p_search),'') is not null
    and (
      u.full_name ilike '%'||trim(p_search)||'%'
      or u.email ilike '%'||trim(p_search)||'%'
      or u.id::text ilike '%'||trim(p_search)||'%'
    )
  order by u.created_at desc
  limit greatest(1,least(coalesce(p_limit,10),25));
$function$;

create or replace function public.admin_get_service_feature_user_overrides(p_user_id uuid)
returns table(feature_key text,mode text,admin_reason text,user_message text,updated_at timestamptz,updated_by uuid)
language sql security definer set search_path='' stable
as $function$
  select o.feature_key,o.mode,o.admin_reason,o.user_message,o.updated_at,o.updated_by
  from public.service_feature_user_overrides o
  where public.is_safetag_admin()
    and public.admin_has_permission('settings.view')
    and o.user_id=p_user_id
  order by o.feature_key;
$function$;

-- Admin item controls are RPC-only; direct table writes remain denied by RLS.
create or replace function public.admin_set_item_qr_active(p_item_id uuid,p_active boolean)
returns boolean
language plpgsql security definer set search_path=''
as $function$
begin
  if not public.is_safetag_admin() or not public.admin_has_permission('items.manage') then
    raise exception 'Not authorized';
  end if;
  if p_item_id is null or p_active is null then raise exception 'Invalid item QR state'; end if;

  perform set_config('safetag.internal_system','1',true);
  update public.items set qr_active=p_active,updated_at=now() where id=p_item_id;
  if not found then raise exception 'Item not found'; end if;

  perform public.admin_log_action(
    case when p_active then 'item.qr_activate' else 'item.qr_deactivate' end,
    'item',p_item_id::text,
    case when p_active then '물건 QR 활성화' else '물건 QR 비활성화' end,
    jsonb_build_object('qr_active',p_active)
  );
  return true;
end;
$function$;

create or replace function public.admin_set_item_status(p_item_id uuid,p_status text)
returns boolean
language plpgsql security definer set search_path=''
as $function$
begin
  if not public.is_safetag_admin() or not public.admin_has_permission('items.manage') then
    raise exception 'Not authorized';
  end if;
  if p_item_id is null or p_status not in ('active','lost','recovered') then raise exception 'Invalid item status'; end if;

  perform set_config('safetag.internal_system','1',true);
  update public.items set status=p_status,updated_at=now() where id=p_item_id;
  if not found then raise exception 'Item not found'; end if;

  perform public.admin_log_action(
    'item.status_change','item',p_item_id::text,
    '물건 상태를 '||p_status||'로 변경',
    jsonb_build_object('status',p_status)
  );
  return true;
end;
$function$;

revoke all on function public.admin_set_item_qr_active(uuid,boolean) from public,anon;
grant execute on function public.admin_set_item_qr_active(uuid,boolean) to authenticated;
revoke all on function public.admin_set_item_status(uuid,text) from public,anon;
grant execute on function public.admin_set_item_status(uuid,text) to authenticated;

commit;
