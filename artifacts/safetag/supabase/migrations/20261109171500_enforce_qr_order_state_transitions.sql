-- Enforce the QR order lifecycle in the database, not only in the admin UI.
-- Allowed transitions: pending -> paid/cancelled -> preparing -> shipped -> delivered.
-- Delivered and cancelled orders are terminal.

create or replace function public.admin_update_qr_order_status(
  p_order_id uuid,
  p_status text,
  p_note text default null
)
returns jsonb
language plpgsql
security definer
set search_path=''
as $$
declare
  v_order public.qr_orders;
  v_old text;
  v_status_changed boolean;
begin
  if not public.is_safetag_admin() or not public.admin_has_permission('orders.manage') then
    raise exception 'ADMIN_FORBIDDEN';
  end if;

  if p_status not in ('pending','paid','preparing','shipped','delivered','cancelled') then
    raise exception 'INVALID_ORDER_STATUS';
  end if;

  select * into v_order
  from public.qr_orders
  where id = p_order_id
  for update;

  if not found then
    raise exception 'ORDER_NOT_FOUND';
  end if;

  v_old := v_order.status;
  v_status_changed := v_old <> p_status;

  if v_status_changed and not (
    (v_old = 'pending' and p_status in ('paid','cancelled'))
    or (v_old = 'paid' and p_status in ('preparing','cancelled'))
    or (v_old = 'preparing' and p_status in ('shipped','cancelled'))
    or (v_old = 'shipped' and p_status in ('delivered','cancelled'))
  ) then
    raise exception 'ORDER_INVALID_TRANSITION: % -> %', v_old, p_status;
  end if;

  if v_status_changed and p_status = 'cancelled' then
    update public.qr_stickers s
    set status = 'available',
        user_id = null,
        item_id = null,
        assigned_at = null,
        registered_at = null
    where s.id in (
      select os.sticker_id
      from public.qr_order_stickers os
      where os.order_id = p_order_id
    )
    and s.status = 'reserved';
  end if;

  if v_status_changed and p_status = 'paid' then
    update public.qr_orders
    set paid_at = coalesce(paid_at, now())
    where id = p_order_id;
  end if;

  if v_status_changed and p_status = 'shipped' then
    update public.qr_orders
    set shipped_at = coalesce(shipped_at, now())
    where id = p_order_id;
  end if;

  if v_status_changed and p_status = 'delivered' then
    update public.qr_stickers s
    set status = 'delivered',
        user_id = v_order.user_id,
        assigned_at = coalesce(s.assigned_at, now())
    where s.id in (
      select os.sticker_id
      from public.qr_order_stickers os
      where os.order_id = p_order_id
    )
    and s.status = 'reserved';

    update public.qr_orders
    set delivered_at = coalesce(delivered_at, now())
    where id = p_order_id;
  end if;

  if v_status_changed and p_status = 'cancelled' then
    update public.qr_orders
    set cancelled_at = coalesce(cancelled_at, now())
    where id = p_order_id;
  end if;

  update public.qr_orders
  set status = p_status,
      note = coalesce(nullif(btrim(p_note), ''), note),
      updated_at = now()
  where id = p_order_id;

  insert into public.admin_audit_logs(actor_id, action, target_type, target_id, summary, metadata)
  values (
    (select auth.uid()),
    case when v_status_changed then 'order.status_change' else 'order.note_update' end,
    'qr_order',
    p_order_id::text,
    case when v_status_changed then 'QR 주문 상태를 변경했습니다.' else 'QR 주문 운영 메모를 수정했습니다.' end,
    jsonb_build_object(
      'from', v_old,
      'to', p_status,
      'order_number', v_order.order_number,
      'status_changed', v_status_changed
    )
  );

  return jsonb_build_object(
    'id', p_order_id,
    'order_number', v_order.order_number,
    'status', p_status
  );
end;
$$;

revoke all on function public.admin_update_qr_order_status(uuid,text,text) from public, anon, authenticated;
grant execute on function public.admin_update_qr_order_status(uuid,text,text) to authenticated;
