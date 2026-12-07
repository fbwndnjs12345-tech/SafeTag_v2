begin;
drop policy if exists organization_lost_found_member_insert on public.organization_lost_found_items;
drop policy if exists organization_lost_found_staff_insert on public.organization_lost_found_items;
create policy organization_lost_found_member_insert on public.organization_lost_found_items for insert to authenticated
with check(private.can_access_organization_location(organization_id,location_id)
 and (reporter_id is null or reporter_id=(select auth.uid()))
 and status not in ('owner_verification','return_pending','returned')
 and (assigned_to is null or exists(select 1 from public.organization_members m where m.organization_id=organization_id and m.user_id=assigned_to and m.status='active')));
revoke insert(owner_user_id) on public.organization_lost_found_items from authenticated;
commit;