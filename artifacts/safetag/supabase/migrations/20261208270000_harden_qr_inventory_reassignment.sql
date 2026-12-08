begin;

create or replace function public.admin_set_qr_sticker_status(p_id uuid,p_status text)
returns boolean
language plpgsql
security definer
set search_path=''
as $function$
begin
  if not public.admin_has_permission('qr.manage') then raise exception 'Not authorized'; end if;
  if p_status not in ('available','reserved','retired') then raise exception 'USE_ASSIGN_FOR_DELIVERY'; end if;
  update public.qr_stickers
  set status=p_status,user_id=null,item_id=null,organization_id=null,organization_item_id=null,
      assigned_at=null,registered_at=null,asset_email_sent_at=null
  where id=p_id and status<>'registered' and organization_item_id is null;
  if not found then raise exception 'QR_STICKER_NOT_RESETTABLE'; end if;
  return true;
end;
$function$;

create or replace function public.admin_assign_qr_sticker_for_sale(
  p_id uuid,
  p_email text,
  p_product_type text default 'sticker'
)
returns jsonb
language plpgsql
security definer
set search_path=''
as $function$
declare
  v_user_id uuid;
  v_row jsonb;
begin
  if not public.admin_has_permission('qr.manage') then raise exception 'Not authorized'; end if;
  if p_product_type not in ('sticker','png') then raise exception 'INVALID_PRODUCT_TYPE'; end if;
  select u.id into v_user_id from public.users u
  where lower(trim(u.email))=lower(trim(p_email)) limit 1;
  if v_user_id is null then raise exception 'USER_NOT_FOUND'; end if;

  update public.qr_stickers
  set status='delivered',user_id=v_user_id,product_type=p_product_type,
      assigned_at=coalesce(assigned_at,now()),item_id=null,organization_id=null,
      organization_item_id=null,registered_at=null,asset_email_sent_at=null
  where id=p_id and status in ('available','reserved','delivered')
    and organization_item_id is null;
  if not found then raise exception 'QR_STICKER_NOT_ASSIGNABLE'; end if;

  select to_jsonb(x) into v_row
  from (
    select s.id,s.qr_token,s.serial_code,s.status,s.product_type,s.item_id,s.user_id,
      s.organization_id,s.organization_item_id,s.created_at,s.assigned_at,s.registered_at,
      s.asset_email_sent_at,i.name item_name,u.email user_email,u.full_name user_name,
      o.name organization_name
    from public.qr_stickers s
    left join public.items i on i.id=s.item_id
    left join public.users u on u.id=s.user_id
    left join public.organizations o on o.id=s.organization_id
    where s.id=p_id limit 1
  ) x;
  return v_row;
end;
$function$;

revoke all on function public.admin_set_qr_sticker_status(uuid,text) from public,anon,authenticated;
grant execute on function public.admin_set_qr_sticker_status(uuid,text) to authenticated;
revoke all on function public.admin_assign_qr_sticker_for_sale(uuid,text,text) from public,anon,authenticated;
grant execute on function public.admin_assign_qr_sticker_for_sale(uuid,text,text) to authenticated;

commit;
