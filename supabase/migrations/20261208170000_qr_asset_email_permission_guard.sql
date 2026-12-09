begin;

create or replace function public.admin_get_qr_sticker_for_email(p_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path=''
as $function$
declare v_row jsonb;
begin
  if not public.is_safetag_admin() or not public.admin_has_permission('qr.manage') then
    raise exception 'Not authorized';
  end if;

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
$function$;

revoke all on function public.admin_get_qr_sticker_for_email(uuid) from public,anon;
grant execute on function public.admin_get_qr_sticker_for_email(uuid) to authenticated;

commit;