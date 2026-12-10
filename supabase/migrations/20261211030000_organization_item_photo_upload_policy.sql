-- Allow authorized organization members to upload lost-and-found item photos.
-- Branding assets remain restricted to organization owners and admins.
begin;

drop policy if exists organization_item_image_member_insert on storage.objects;
create policy organization_item_image_member_insert
on storage.objects for insert to authenticated
with check (
  bucket_id = 'organization-branding'
  and (storage.foldername(name))[2] = 'items'
  and private.can_access_organization_location(
    ((storage.foldername(name))[1])::uuid,
    nullif((storage.foldername(name))[3], 'unassigned')::uuid
  )
);

commit;
