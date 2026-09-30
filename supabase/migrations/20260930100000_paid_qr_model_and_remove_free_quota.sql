-- SafeTag paid QR model: remove legacy free item quota enforcement and support sale metadata.
begin;

-- Legacy quota column remains for backward compatibility, but it no longer controls registration.
update public.users set item_limit = 1000 where item_limit < 1000;

create or replace function public.enforce_item_limit_before_insert()
returns trigger
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
begin
  -- Legacy free-tier quota enforcement has been removed.
  return new;
end;
$$;

create or replace function public.register_item_with_sticker(
  p_qr_token uuid,
  p_name text,
  p_description text,
  p_category text,
  p_color text,
  p_image_url text
)
returns public.items
language plpgsql
security definer
set search_path=''
as $$
declare
  current_user_id uuid := auth.uid();
  result public.items;
  sticker public.qr_stickers;
begin
  if current_user_id is null then raise exception 'Not authenticated'; end if;
  if p_qr_token is null then raise exception 'QR_STICKER_REQUIRED'; end if;
  if not public.is_service_feature_write_allowed('item_create') then raise exception 'SERVICE_FEATURE_DISABLED:item_create'; end if;
  if not public.is_service_feature_write_allowed('qr_manage') then raise exception 'SERVICE_FEATURE_DISABLED:qr_manage'; end if;

  select * into sticker from public.qr_stickers where qr_token=p_qr_token for update;
  if sticker.id is null then raise exception 'QR_STICKER_NOT_FOUND'; end if;
  if sticker.status <> 'delivered' then raise exception 'QR_STICKER_NOT_DELIVERED'; end if;
  if sticker.user_id is distinct from current_user_id then raise exception 'QR_STICKER_NOT_ASSIGNED_TO_USER'; end if;

  insert into public.items (user_id,name,description,category,color,image_url,qr_token,qr_active,qr_design)
  values (current_user_id,p_name,nullif(p_description,''),p_category,nullif(p_color,''),p_image_url,p_qr_token,true,'basic')
  returning * into result;

  update public.qr_stickers
  set status='registered', item_id=result.id, registered_at=now()
  where id=sticker.id;

  return result;
end;
$$;

revoke all on function public.register_item_with_sticker(uuid,text,text,text,text,text) from public,anon;
grant execute on function public.register_item_with_sticker(uuid,text,text,text,text,text) to authenticated;

alter table public.qr_stickers
  add column if not exists product_type text not null default 'sticker',
  add column if not exists asset_email_sent_at timestamptz;

alter table public.qr_stickers
  drop constraint if exists qr_stickers_product_type_check;
alter table public.qr_stickers
  add constraint qr_stickers_product_type_check
  check (product_type in ('sticker','png'));

create index if not exists qr_stickers_product_type_idx on public.qr_stickers(product_type);

create or replace function public.admin_assign_qr_sticker_for_sale(
  p_id uuid,
  p_email text,
  p_product_type text default 'sticker'
)
returns jsonb
language plpgsql
security definer
set search_path=''
as $$
declare
  v_uid uuid:=auth.uid();
  v_user_id uuid;
  v_row jsonb;
begin
  if not exists(
    select 1 from public.admin_permissions ap
    where ap.user_id=v_uid and ap.permission_key='qr.manage'
  ) and v_uid<>'35d265d9-12e6-497c-bf5d-4ef389a94bfb'::uuid
  then raise exception 'Not authorized'; end if;

  if p_product_type not in ('sticker','png') then raise exception 'INVALID_PRODUCT_TYPE'; end if;

  select u.id into v_user_id
  from public.users u
  where lower(trim(u.email))=lower(trim(p_email))
  limit 1;

  if v_user_id is null then raise exception 'USER_NOT_FOUND'; end if;

  update public.qr_stickers
  set status='delivered',
      user_id=v_user_id,
      product_type=p_product_type,
      assigned_at=coalesce(assigned_at,now()),
      item_id=null,
      registered_at=null,
      asset_email_sent_at=null
  where id=p_id and status in ('available','reserved','delivered');

  if not found then raise exception 'QR_STICKER_NOT_ASSIGNABLE'; end if;

  select to_jsonb(x) into v_row
  from (
    select s.id,s.qr_token,s.status,s.product_type,s.item_id,s.user_id,s.created_at,
           s.assigned_at,s.registered_at,s.asset_email_sent_at,
           i.name item_name,u.email user_email,u.full_name user_name
    from public.qr_stickers s
    left join public.items i on i.id=s.item_id
    left join public.users u on u.id=s.user_id
    where s.id=p_id
    limit 1
  ) x;

  return v_row;
end;
$$;

revoke all on function public.admin_assign_qr_sticker_for_sale(uuid,text,text) from public,anon,authenticated;
grant execute on function public.admin_assign_qr_sticker_for_sale(uuid,text,text) to authenticated;

create or replace function public.admin_mark_qr_asset_email_sent(p_id uuid)
returns boolean
language plpgsql
security definer
set search_path=''
as $$
declare v_uid uuid:=auth.uid();
begin
  if not exists(
    select 1 from public.admin_permissions ap
    where ap.user_id=v_uid and ap.permission_key='qr.manage'
  ) and v_uid<>'35d265d9-12e6-497c-bf5d-4ef389a94bfb'::uuid
  then raise exception 'Not authorized'; end if;
  update public.qr_stickers set asset_email_sent_at=now() where id=p_id;
  return found;
end;
$$;

revoke all on function public.admin_mark_qr_asset_email_sent(uuid) from public,anon,authenticated;
grant execute on function public.admin_mark_qr_asset_email_sent(uuid) to authenticated;

commit;
