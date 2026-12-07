begin;
create or replace function private.admin_list_organizations()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null or not public.is_safetag_admin() then
    raise exception 'ADMIN_FORBIDDEN';
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', o.id, 'name', o.name, 'slug', o.slug,
      'organization_type', o.organization_type, 'status', o.status,
      'created_at', o.created_at, 'updated_at', o.updated_at,
      'member_count', (select count(*) from public.organization_members m where m.organization_id=o.id and m.status='active'),
      'item_count', (select count(*) from public.organization_lost_found_items i where i.organization_id=o.id),
      'open_task_count', (select count(*) from public.organization_tasks t where t.organization_id=o.id and t.status in ('open','in_progress'))
    ) order by o.created_at desc)
    from public.organizations o
  ), '[]'::jsonb);
end;
$$;

create or replace function private.admin_set_organization_status(p_organization_id uuid, p_status text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare v_old_status text;
begin
  if auth.uid() is null or not public.is_safetag_admin() then
    raise exception 'ADMIN_FORBIDDEN';
  end if;
  if p_status not in ('active','suspended') then
    raise exception 'INVALID_ORGANIZATION_STATUS';
  end if;
  select status into v_old_status from public.organizations where id=p_organization_id for update;
  if v_old_status is null then raise exception 'ORGANIZATION_NOT_FOUND'; end if;
  update public.organizations set status=p_status where id=p_organization_id;
  insert into public.organization_audit_logs(organization_id,actor_id,action,resource_type,resource_id,details)
  values(p_organization_id,auth.uid(),'platform.organization_status_changed','organization',p_organization_id,
    jsonb_build_object('from',v_old_status,'to',p_status));
end;
$$;

revoke all on function private.admin_list_organizations() from public, anon, authenticated, service_role;
revoke all on function private.admin_set_organization_status(uuid,text) from public, anon, authenticated, service_role;
grant usage on schema private to authenticated;
grant execute on function private.admin_list_organizations() to authenticated;
grant execute on function private.admin_set_organization_status(uuid,text) to authenticated;

create or replace function public.admin_list_organizations()
returns jsonb language sql security invoker set search_path=''
as $$ select private.admin_list_organizations(); $$;
create or replace function public.admin_set_organization_status(p_organization_id uuid,p_status text)
returns void language sql security invoker set search_path=''
as $$ select private.admin_set_organization_status(p_organization_id,p_status); $$;
revoke all on function public.admin_list_organizations() from public,anon,service_role;
revoke all on function public.admin_set_organization_status(uuid,text) from public,anon,service_role;
grant execute on function public.admin_list_organizations() to authenticated;
grant execute on function public.admin_set_organization_status(uuid,text) to authenticated;
commit;