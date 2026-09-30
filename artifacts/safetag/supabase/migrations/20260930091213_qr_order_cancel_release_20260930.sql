-- Release reserved QR inventory when a customer's pending payment is cancelled or fails.
create or replace function public.cancel_my_qr_order(p_order_id uuid)
returns jsonb
language plpgsql
security definer
set search_path=''
as $$
declare
  v_uid uuid := auth.uid();
  v_order public.qr_orders;
begin
  if v_uid is null then raise exception 'AUTH_REQUIRED'; end if;
  select * into v_order
  from public.qr_orders
  where id=p_order_id and user_id=v_uid
  for update;
  if not found then raise exception 'ORDER_NOT_FOUND'; end if;
  if v_order.status='cancelled' then
    return jsonb_build_object('id',v_order.id,'status','cancelled');
  end if;
  if v_order.status<>'pending' then raise exception 'ORDER_NOT_CANCELLABLE'; end if;

  update public.qr_stickers s
  set status='available', user_id=null, item_id=null, assigned_at=null
  where s.id in (
    select sticker_id from public.qr_order_stickers where order_id=v_order.id
  ) and s.status='reserved';

  update public.qr_orders
  set status='cancelled', cancelled_at=coalesce(cancelled_at,now()), updated_at=now()
  where id=v_order.id;

  return jsonb_build_object('id',v_order.id,'order_number',v_order.order_number,'status','cancelled');
end;
$$;

revoke all on function public.cancel_my_qr_order(uuid) from public,anon,authenticated;
grant execute on function public.cancel_my_qr_order(uuid) to authenticated;