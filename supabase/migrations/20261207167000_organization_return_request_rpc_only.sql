begin;
drop policy if exists organization_return_requests_insert on public.organization_return_requests;
drop policy if exists organization_return_requests_update on public.organization_return_requests;
grant select on public.organization_return_requests to authenticated;
revoke insert,update,delete on public.organization_return_requests from anon,authenticated;

drop policy if exists organization_lost_found_member_insert on public.organization_lost_found_items;
create policy organization_lost_found_member_insert on public.organization_lost_found_items for insert to authenticated
with check(private.can_access_organization_location(organization_id,location_id)
 and (reporter_id is null or reporter_id=(select auth.uid()))
 and status not in ('owner_verification','return_pending','returned'));

drop policy if exists organization_lost_found_staff_update on public.organization_lost_found_items;
create policy organization_lost_found_staff_update on public.organization_lost_found_items for update to authenticated
using(private.can_access_organization_location(organization_id,location_id)
 and private.has_organization_role_at_location(organization_id,location_id,array['owner','admin','manager','staff']))
with check(private.can_access_organization_location(organization_id,location_id)
 and private.has_organization_role_at_location(organization_id,location_id,array['owner','admin','manager','staff'])
 and status not in ('owner_verification','return_pending','returned'));
commit;