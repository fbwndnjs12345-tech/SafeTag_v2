drop policy if exists organization_locations_manager_update on public.organization_locations;
create policy organization_locations_manager_update on public.organization_locations for update to authenticated
using(private.can_manage_organization_location(organization_id,id))
with check(private.can_manage_organization_location(organization_id,id)
 and (
  (parent_id is null and (
    private.has_organization_role(organization_id,array['owner','admin'])
    or exists(select 1 from public.organization_members m where m.organization_id=organization_id and m.user_id=(select auth.uid())
      and m.scope_type='location' and m.scope_location_id=id and m.status='active' and m.role in ('manager','staff'))
  ))
  or (parent_id is not null and private.can_manage_organization_location(organization_id,parent_id))
 ));