begin;

drop policy if exists "Org members can view private item photos" on storage.objects;
create policy "Org members can view private item photos"
on storage.objects for select to authenticated
using (
  bucket_id='organization-item-photos'
  and exists (
    select 1 from public.organization_members m
    join public.organizations o on o.id=m.organization_id
    where m.organization_id=split_part(storage.objects.name,'/',1)::uuid
      and m.user_id=auth.uid() and m.status='active' and o.status='active'
  )
);

drop policy if exists "Org operators can upload private item photos" on storage.objects;
create policy "Org operators can upload private item photos"
on storage.objects for insert to authenticated
with check (
  bucket_id='organization-item-photos'
  and exists (
    select 1 from public.organization_members m
    join public.organizations o on o.id=m.organization_id
    where m.organization_id=split_part(storage.objects.name,'/',1)::uuid
      and m.user_id=auth.uid() and m.status='active'
      and m.role in ('owner','admin','manager','staff') and o.status='active'
  )
);

drop policy if exists "Org operators can delete private item photos" on storage.objects;
create policy "Org operators can delete private item photos"
on storage.objects for delete to authenticated
using (
  bucket_id='organization-item-photos'
  and exists (
    select 1 from public.organization_members m
    join public.organizations o on o.id=m.organization_id
    where m.organization_id=split_part(storage.objects.name,'/',1)::uuid
      and m.user_id=auth.uid() and m.status='active'
      and m.role in ('owner','admin','manager','staff') and o.status='active'
  )
);

commit;
