begin;
revoke select on public.organization_lost_found_items from public,anon,authenticated;
grant select(id,organization_id,location_id,record_type,title,description,category,color,image_paths,status,storage_location,reporter_id,assigned_to,owner_user_id,found_at,returned_at,created_at,updated_at)
 on public.organization_lost_found_items to authenticated;

create or replace function private.get_organization_item_reporter_contact(p_item_id uuid)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare v_item public.organization_lost_found_items%rowtype;
begin
 if auth.uid() is null then raise exception 'AUTHENTICATION_REQUIRED';end if;
 select * into v_item from public.organization_lost_found_items where id=p_item_id;
 if not found then raise exception 'ITEM_NOT_FOUND';end if;
 if not private.has_organization_role_at_location(v_item.organization_id,v_item.location_id,array['owner','admin','manager','staff']) then raise exception 'FORBIDDEN';end if;
 return jsonb_build_object('reporter_name',v_item.reporter_name,'reporter_contact',v_item.reporter_contact);
end $$;
revoke all on function private.get_organization_item_reporter_contact(uuid) from public,anon,service_role;
grant execute on function private.get_organization_item_reporter_contact(uuid) to authenticated;
create or replace function public.organization_get_item_reporter_contact(p_item_id uuid)
returns jsonb language sql security invoker set search_path=''
as $$ select private.get_organization_item_reporter_contact(p_item_id); $$;
revoke all on function public.organization_get_item_reporter_contact(uuid) from public,anon,service_role;
grant execute on function public.organization_get_item_reporter_contact(uuid) to authenticated;

revoke select on public.organization_invites from public,anon,authenticated;
grant select(id,organization_id,email,role,scope_type,scope_location_id,expires_at,accepted_at,created_at)
 on public.organization_invites to authenticated;
commit;