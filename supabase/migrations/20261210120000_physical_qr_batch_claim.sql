-- Physical QR inventory and owner self-claim flow.
-- Additive only: preserves existing qr_stickers columns, statuses, RPCs, and RLS.
begin;

alter table public.qr_stickers add column if not exists serial_code text;
alter table public.qr_stickers add column if not exists product_variant text not null default 'sticker';
alter table public.qr_stickers add column if not exists batch_note text;

update public.qr_stickers
set product_variant = case
  when product_type = 'keyring' then 'keyring'
  when product_type = 'luggage' then 'luggage_tag'
  else 'sticker'
end
where product_variant = 'sticker';

create unique index if not exists qr_stickers_serial_code_uidx
  on public.qr_stickers(serial_code) where serial_code is not null;
create index if not exists qr_stickers_product_variant_idx
  on public.qr_stickers(product_variant);

create or replace function public.admin_issue_physical_qr_batch(
  p_count integer,
  p_variant text default 'sticker',
  p_batch_note text default ''
) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_count integer := coalesce(p_count, 0);
  v_variant text := coalesce(nullif(btrim(p_variant), ''), 'sticker');
  v_note text := left(btrim(coalesce(p_batch_note, '')), 500);
  v_serial text;
  v_token uuid;
  v_id uuid;
  v_rows jsonb := '[]'::jsonb;
  i integer;
begin
  if auth.uid() is null or not public.admin_has_permission('qr.manage') then
    raise exception 'Not authorized' using errcode = '42501';
  end if;
  if v_count < 1 or v_count > 200 then raise exception 'INVALID_COUNT'; end if;
  if v_variant not in ('sticker','keyring','luggage_tag') then raise exception 'INVALID_PRODUCT_VARIANT'; end if;

  for i in 1..v_count loop
    loop
      v_serial := 'ST-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));
      exit when not exists(select 1 from public.qr_stickers where serial_code = v_serial);
    end loop;
    insert into public.qr_stickers(status, product_type, serial_code, product_variant, batch_note)
    values ('available', 'sticker', v_serial, v_variant, nullif(v_note, ''))
    returning id, qr_token into v_id, v_token;
    v_rows := v_rows || jsonb_build_array(jsonb_build_object(
      'id', v_id, 'qr_token', v_token, 'serial_code', v_serial,
      'status', 'available', 'product_type', 'sticker',
      'product_variant', v_variant, 'batch_note', nullif(v_note, '')
    ));
  end loop;
  return v_rows;
end;
$$;
revoke all on function public.admin_issue_physical_qr_batch(integer,text,text) from public, anon;
grant execute on function public.admin_issue_physical_qr_batch(integer,text,text) to authenticated;

create or replace function public.get_public_qr_sticker_by_code(p_code text)
returns jsonb
language plpgsql security definer set search_path = '' stable
as $$
declare v_code text := upper(btrim(coalesce(p_code, ''))); v_row jsonb;
begin
  if auth.uid() is null then raise exception 'Not authenticated' using errcode = '28000'; end if;
  if v_code = '' then return null; end if;
  select jsonb_build_object(
    'id', s.id, 'qr_token', s.qr_token, 'serial_code', s.serial_code,
    'status', s.status, 'product_type', s.product_type
  ) into v_row
  from public.qr_stickers s
  where (s.serial_code is not null and upper(s.serial_code) = v_code)
     or s.qr_token::text = lower(v_code)
  limit 1;
  return v_row;
end;
$$;
revoke all on function public.get_public_qr_sticker_by_code(text) from public, anon;
grant execute on function public.get_public_qr_sticker_by_code(text) to authenticated;

create or replace function public.claim_physical_qr_sticker(
  p_code text,
  p_name text,
  p_description text default '',
  p_category text default 'other',
  p_brand text default '',
  p_color text default '',
  p_image_url text default null
) returns public.items
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_code text := upper(btrim(coalesce(p_code, '')));
  v_sticker public.qr_stickers;
  v_item public.items;
  v_category text := coalesce(nullif(btrim(coalesce(p_category, '')), ''), 'other');
  v_image_path text;
begin
  if v_uid is null then raise exception 'Not authenticated' using errcode='28000'; end if;
  if v_code = '' then raise exception 'QR_STICKER_REQUIRED'; end if;
  if nullif(btrim(coalesce(p_name, '')), '') is null then raise exception 'ITEM_NAME_REQUIRED'; end if;
  if char_length(btrim(p_name)) > 50 then raise exception 'ITEM_NAME_TOO_LONG'; end if;
  if char_length(coalesce(p_description, '')) > 300 then raise exception 'ITEM_DESCRIPTION_TOO_LONG'; end if;
  if char_length(coalesce(p_brand, '')) > 50 then raise exception 'ITEM_BRAND_TOO_LONG'; end if;
  if char_length(coalesce(p_color, '')) > 20 then raise exception 'ITEM_COLOR_TOO_LONG'; end if;
  if v_category not in ('electronics','bag','clothing','accessories','keys','wallet','bicycle','pet','sports','other') then raise exception 'ITEM_CATEGORY_INVALID'; end if;
  if not public.is_service_feature_write_allowed('item_create', v_uid) then raise exception 'SERVICE_FEATURE_DISABLED:item_create'; end if;
  if not public.is_service_feature_write_allowed('qr_manage', v_uid) then raise exception 'SERVICE_FEATURE_DISABLED:qr_manage'; end if;

  if p_image_url is not null then
    if p_image_url !~ '^https?://[^/]+/storage/v1/object/public/item-images/[0-9a-fA-F-]{36}/[A-Za-z0-9._-]+$' then raise exception 'ITEM_IMAGE_URL_INVALID'; end if;
    v_image_path := substring(p_image_url from '^https?://[^/]+/storage/v1/object/public/item-images/([0-9a-fA-F-]{36}/[A-Za-z0-9._-]+)$');
    if split_part(v_image_path, '/', 1) <> v_uid::text then raise exception 'ITEM_IMAGE_NOT_OWNED' using errcode='42501'; end if;
    if not exists(select 1 from storage.objects o where o.bucket_id='item-images' and o.name=v_image_path and o.owner_id=v_uid::text) then raise exception 'ITEM_IMAGE_NOT_FOUND_OR_NOT_OWNED' using errcode='42501'; end if;
  end if;

  select * into v_sticker from public.qr_stickers s
  where (s.serial_code is not null and upper(s.serial_code)=v_code)
     or s.qr_token::text=lower(v_code)
  for update;
  if v_sticker.id is null then raise exception 'QR_STICKER_NOT_FOUND'; end if;
  if v_sticker.product_type <> 'sticker' then raise exception 'QR_STICKER_NOT_PHYSICAL'; end if;
  if v_sticker.status = 'registered' or v_sticker.item_id is not null then raise exception 'QR_STICKER_ALREADY_REGISTERED'; end if;
  if v_sticker.status = 'retired' then raise exception 'QR_STICKER_RETIRED'; end if;
  if v_sticker.status = 'delivered' and v_sticker.user_id is distinct from v_uid then raise exception 'QR_STICKER_ASSIGNED_TO_OTHER_USER'; end if;
  if v_sticker.status not in ('available','delivered') then raise exception 'QR_STICKER_NOT_CLAIMABLE'; end if;

  insert into public.items(user_id,name,description,category,brand,color,image_url,qr_token,qr_active,qr_design)
  values(v_uid,btrim(p_name),nullif(btrim(coalesce(p_description,'')),''),v_category,
    nullif(btrim(coalesce(p_brand,'')),''),nullif(btrim(coalesce(p_color,'')),''),p_image_url,
    v_sticker.qr_token,true,'basic')
  returning * into v_item;

  update public.qr_stickers
  set status='registered', user_id=v_uid, item_id=v_item.id,
      assigned_at=coalesce(assigned_at,now()), registered_at=now()
  where id=v_sticker.id;
  return v_item;
end;
$$;
revoke all on function public.claim_physical_qr_sticker(text,text,text,text,text,text,text) from public, anon;
grant execute on function public.claim_physical_qr_sticker(text,text,text,text,text,text,text) to authenticated;

create or replace function public.admin_qr_stickers(
  p_page integer default 0, p_page_size integer default 25,
  p_search text default '', p_status text default ''
) returns jsonb
language plpgsql security definer set search_path = '' stable
as $$
declare
  v_offset integer := greatest(coalesce(p_page,0),0)*least(greatest(coalesce(p_page_size,25),1),100);
  v_size integer := least(greatest(coalesce(p_page_size,25),1),100);
  v_search text := lower(trim(coalesce(p_search,'')));
  v_status text := trim(coalesce(p_status,''));
  v_total bigint;
  v_rows jsonb;
begin
  if auth.uid() is null or not public.admin_has_permission('qr.view') then
    raise exception 'Not authorized' using errcode = '42501';
  end if;
  select count(*) into v_total from public.qr_stickers s
  left join public.items i on i.id=s.item_id
  left join public.users u on u.id=s.user_id
  left join public.organizations o on o.id=s.organization_id
  where (v_status='' or s.status=v_status)
    and (v_search='' or lower(s.qr_token::text) like '%'||v_search||'%'
      or lower(coalesce(s.serial_code,'')) like '%'||v_search||'%'
      or lower(coalesce(i.name,'')) like '%'||v_search||'%'
      or lower(coalesce(u.email,'')) like '%'||v_search||'%'
      or lower(coalesce(o.name,'')) like '%'||v_search||'%');
  select coalesce(jsonb_agg(to_jsonb(x) order by x.created_at desc),'[]'::jsonb) into v_rows
  from (
    select s.id,s.qr_token,s.serial_code,s.product_variant,s.batch_note,s.status,s.product_type,
      s.item_id,s.user_id,s.organization_id,s.organization_item_id,s.created_at,s.assigned_at,
      s.registered_at,s.asset_email_sent_at,i.name item_name,u.email user_email,
      u.full_name user_name,o.name organization_name
    from public.qr_stickers s
    left join public.items i on i.id=s.item_id
    left join public.users u on u.id=s.user_id
    left join public.organizations o on o.id=s.organization_id
    where (v_status='' or s.status=v_status)
      and (v_search='' or lower(s.qr_token::text) like '%'||v_search||'%'
        or lower(coalesce(s.serial_code,'')) like '%'||v_search||'%'
        or lower(coalesce(i.name,'')) like '%'||v_search||'%'
        or lower(coalesce(u.email,'')) like '%'||v_search||'%'
        or lower(coalesce(o.name,'')) like '%'||v_search||'%')
    order by s.created_at desc offset v_offset limit v_size
  ) x;
  return jsonb_build_object('rows',v_rows,'total',v_total);
end;
$$;
revoke all on function public.admin_qr_stickers(integer,integer,text,text) from public, anon;
grant execute on function public.admin_qr_stickers(integer,integer,text,text) to authenticated;

commit;
