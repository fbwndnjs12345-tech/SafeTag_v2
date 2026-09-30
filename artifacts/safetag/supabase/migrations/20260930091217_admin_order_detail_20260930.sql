-- SafeTag admin order detail for real operations.
create or replace function public.admin_get_qr_order(p_order_id uuid)
returns jsonb
language sql
security definer
set search_path=''
stable
as $$
  select case when o.id is null then null else jsonb_build_object(
    'id',o.id,'order_number',o.order_number,'buyer_email',o.buyer_email,'buyer_name',u.full_name,
    'quantity',o.quantity,'status',o.status,'note',o.note,'created_at',o.created_at,'updated_at',o.updated_at,
    'paid_at',o.paid_at,'shipped_at',o.shipped_at,'delivered_at',o.delivered_at,'cancelled_at',o.cancelled_at,
    'recipient_name',o.recipient_name,'recipient_phone',o.recipient_phone,'postal_code',o.postal_code,
    'address',o.address,'address_detail',o.address_detail,'payment_method',o.payment_method,'payment_amount',o.payment_amount,
    'stickers',(select coalesce(jsonb_agg(jsonb_build_object('id',s.id,'qr_token',s.qr_token,'status',s.status) order by s.created_at), '[]'::jsonb)
      from public.qr_order_stickers os join public.qr_stickers s on s.id=os.sticker_id where os.order_id=o.id)
  ) end
  from public.qr_orders o join public.users u on u.id=o.user_id
  where o.id=p_order_id and public.is_safetag_admin() and public.admin_has_permission('orders.view');
$$;
revoke all on function public.admin_get_qr_order(uuid) from public,anon,authenticated;
grant execute on function public.admin_get_qr_order(uuid) to authenticated;