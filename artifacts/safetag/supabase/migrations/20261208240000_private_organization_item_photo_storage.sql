begin;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('organization-item-photos','organization-item-photos',false,2097152,array['image/png','image/jpeg','image/webp'])
on conflict(id) do update set
  public=false,
  file_size_limit=2097152,
  allowed_mime_types=array['image/png','image/jpeg','image/webp'];

drop policy if exists "Org members can view private item photos" on storage.objects;
create policy "Org members can view private item photos"
on storage.objects for select to authenticated
using (
  bucket_id='organization-item-photos'
  and exists (
    select 1 from public.organization_members m
    where m.organization_id=split_part(name,'/',1)::uuid
      and m.user_id=auth.uid()
      and m.status='active'
  )
);

drop policy if exists "Org operators can upload private item photos" on storage.objects;
create policy "Org operators can upload private item photos"
on storage.objects for insert to authenticated
with check (
  bucket_id='organization-item-photos'
  and exists (
    select 1 from public.organization_members m
    where m.organization_id=split_part(name,'/',1)::uuid
      and m.user_id=auth.uid()
      and m.status='active'
      and m.role in ('owner','admin','manager','staff')
  )
);

drop policy if exists "Org operators can delete private item photos" on storage.objects;
create policy "Org operators can delete private item photos"
on storage.objects for delete to authenticated
using (
  bucket_id='organization-item-photos'
  and exists (
    select 1 from public.organization_members m
    where m.organization_id=split_part(name,'/',1)::uuid
      and m.user_id=auth.uid()
      and m.status='active'
      and m.role in ('owner','admin','manager','staff')
  )
);

commit;
