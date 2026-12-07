drop policy if exists organization_members_visible on public.organization_members;
create policy organization_members_visible on public.organization_members for select to authenticated
using(
 user_id=(select auth.uid())
 or private.has_organization_role(organization_id,array['owner','admin'])
 or (scope_type='location'
   and private.can_access_organization_location(organization_id,scope_location_id)
   and private.has_organization_role_at_location(organization_id,scope_location_id,array['manager']))
);