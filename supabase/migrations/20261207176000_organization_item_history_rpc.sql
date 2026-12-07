create or replace function private.get_organization_item_history(p_item_id uuid)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare v_item public.organization_lost_found_items%rowtype;v_history jsonb;
begin
 if auth.uid() is null then raise exception 'AUTHENTICATION_REQUIRED';end if;
 select * into v_item from public.organization_lost_found_items where id=p_item_id;
 if not found then raise exception 'ITEM_NOT_FOUND';end if;
 if not private.has_organization_role_at_location(v_item.organization_id,v_item.location_id,array['owner','admin','manager','staff']) then raise exception 'FORBIDDEN';end if;
 select coalesce(jsonb_agg(jsonb_build_object('action',a.action,'resource_type',a.resource_type,'actor_id',a.actor_id,'created_at',a.created_at,'details',a.details) order by a.created_at),'[]'::jsonb)
 into v_history
 from public.organization_audit_logs a
 where a.organization_id=v_item.organization_id
 and (
  (a.resource_type='organization_lost_found_items' and a.resource_id=p_item_id)
  or (a.resource_type='organization_return_requests' and (
    a.details->'record'->>'item_id'=p_item_id::text
    or a.details->'record'->'before'->>'item_id'=p_item_id::text
    or a.details->'record'->'after'->>'item_id'=p_item_id::text
  ))
 );
 return v_history;
end $$;
revoke all on function private.get_organization_item_history(uuid) from public,anon,service_role;
grant execute on function private.get_organization_item_history(uuid) to authenticated;
create or replace function public.organization_get_item_history(p_item_id uuid)
returns jsonb language sql security invoker set search_path=''
as $$ select private.get_organization_item_history(p_item_id); $$;
revoke all on function public.organization_get_item_history(uuid) from public,anon,service_role;
grant execute on function public.organization_get_item_history(uuid) to authenticated;