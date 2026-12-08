begin;

create or replace function public.organization_register_lost_found_item_with_sticker(
  p_organization_id uuid,
  p_qr_token uuid,
  p_title text,
  p_record_type text default 'found',
  p_category text default '기타',
  p_description text default null,
  p_location_id uuid default null,
  p_storage_location text default null,
  p_assigned_to uuid default null,
  p_image_paths text[] default '{}'::text[]
)
returns jsonb
language plpgsql
security definer
set search_path=''
as $function$
declare
  v_uid uuid := auth.uid();
  v_member_role text;
  v_sticker public.qr_stickers;
  v_item public.organization_lost_found_items;
begin
  if v_uid is null then raise exception 'AUTH_REQUIRED'; end if;
  if nullif(trim(coalesce(p_title,'')),'') is null or length(trim(p_title)) > 160 then
    raise exception 'INVALID_ITEM_TITLE';
  end if;
  if p_record_type not in ('found','lost') then raise exception 'INVALID_RECORD_TYPE'; end if;

  select om.role into v_member_role
  from public.organization_members om
  where om.organization_id=p_organization_id
    and om.user_id=v_uid
    and om.status='active'
  limit 1;

  if v_member_role is null or v_member_role not in ('owner','admin','manager','staff') then
    raise exception 'ORGANIZATION_ITEM_CREATE_FORBIDDEN';
  end if;
  if not exists(select 1 from public.organizations o where o.id=p_organization_id and o.status='active') then
    raise exception 'ORGANIZATION_NOT_ACTIVE';
  end if;

  if p_location_id is not null and not exists(
    select 1 from public.organization_locations ol
    where ol.id=p_location_id and ol.organization_id=p_organization_id and ol.is_active=true
  ) then raise exception 'LOCATION_NOT_IN_ORGANIZATION'; end if;

  if p_assigned_to is not null and not exists(
    select 1 from public.organization_members om
    where om.organization_id=p_organization_id and om.user_id=p_assigned_to and om.status='active'
  ) then raise exception 'ASSIGNEE_NOT_IN_ORGANIZATION'; end if;

  select * into v_sticker from public.qr_stickers where qr_token=p_qr_token for update;
  if v_sticker.id is null then raise exception 'QR_STICKER_NOT_FOUND'; end if;
  if v_sticker.status <> 'delivered' then
    if v_sticker.status='registered' then raise exception 'QR_STICKER_ALREADY_REGISTERED'; end if;
    if v_sticker.status='retired' then raise exception 'QR_STICKER_RETIRED'; end if;
    raise exception 'QR_STICKER_NOT_DELIVERED';
  end if;
  if v_sticker.organization_id is not null and v_sticker.organization_id<>p_organization_id then
    raise exception 'QR_STICKER_ASSIGNED_TO_OTHER_ORGANIZATION';
  end if;

  insert into public.organization_lost_found_items(
    organization_id,record_type,title,category,description,location_id,
    storage_location,assigned_to,reporter_id,image_paths,status,found_at,qr_sticker_id
  ) values (
    p_organization_id,p_record_type,trim(p_title),coalesce(nullif(trim(p_category),''),'기타'),
    nullif(trim(coalesce(p_description,'')),''),p_location_id,
    nullif(trim(coalesce(p_storage_location,'')),''),p_assigned_to,v_uid,
    coalesce(p_image_paths,'{}'::text[]),
    case when p_record_type='found' then 'found' else 'reported' end,
    case when p_record_type='found' then now() else null end,
    v_sticker.id
  ) returning * into v_item;

  update public.qr_stickers
  set status='registered',organization_id=p_organization_id,
      organization_item_id=v_item.id,registered_at=now(),
      assigned_at=coalesce(assigned_at,now())
  where id=v_sticker.id;

  return to_jsonb(v_item);
end;
$function$;

drop policy if exists "Org members can view private item photos" on storage.objects;
create policy "Org members can view private item photos"
on storage.objects for select to authenticated
using (
  bucket_id='organization-item-photos'
  and exists (
    select 1 from public.organization_members m
    join public.organizations o on o.id=m.organization_id
    where m.organization_id=split_part(name,'/',1)::uuid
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
    where m.organization_id=split_part(name,'/',1)::uuid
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
    where m.organization_id=split_part(name,'/',1)::uuid
      and m.user_id=auth.uid() and m.status='active'
      and m.role in ('owner','admin','manager','staff') and o.status='active'
  )
);

commit;
