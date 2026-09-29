-- QR order payment integration
alter table public.qr_orders
  add column if not exists payment_key text,
  add column if not exists payment_method text,
  add column if not exists payment_amount integer;

create unique index if not exists qr_orders_payment_key_idx on public.qr_orders(payment_key) where payment_key is not null;

insert into public.app_settings(key,value)
values ('qr_sticker_unit_price','5000'),('qr_sticker_shipping_fee','3000')
on conflict (key) do nothing;

create or replace function public.get_qr_order_checkout(p_order_id uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  v_user_id uuid := auth.uid();
  o public.qr_orders;
  v_unit integer;
  v_shipping integer;
  v_total integer;
begin
  if v_user_id is null then raise exception 'AUTH_REQUIRED'; end if;
  select * into o from public.qr_orders where id=p_order_id and user_id=v_user_id;
  if not found then raise exception 'ORDER_NOT_FOUND'; end if;
  if o.status not in ('pending') then raise exception 'ORDER_NOT_PAYABLE'; end if;
  select greatest(0,coalesce(nullif(value,'')::integer,5000)) into v_unit from public.app_settings where key='qr_sticker_unit_price';
  v_unit := coalesce(v_unit,5000);
  select greatest(0,coalesce(nullif(value,'')::integer,3000)) into v_shipping from public.app_settings where key='qr_sticker_shipping_fee';
  v_shipping := coalesce(v_shipping,3000);
  v_total := v_unit * o.quantity + v_shipping;
  return jsonb_build_object('id',o.id,'order_number',o.order_number,'quantity',o.quantity,'unit_price',v_unit,'shipping_fee',v_shipping,'total_amount',v_total,'status',o.status);
end; $$;
revoke all on function public.get_qr_order_checkout(uuid) from public,anon;
grant execute on function public.get_qr_order_checkout(uuid) to authenticated;

create or replace function public.record_qr_payment(p_order_id uuid,p_payment_key text,p_payment_method text,p_amount integer)
returns jsonb language plpgsql security definer set search_path='' as $$
declare v_uid uuid:=auth.uid(); v_order public.qr_orders; v_expected integer; v_unit integer; v_shipping integer;
begin
 if v_uid is null then raise exception 'AUTH_REQUIRED'; end if;
 select * into v_order from public.qr_orders where id=p_order_id and user_id=v_uid for update;
 if not found then raise exception 'ORDER_NOT_FOUND'; end if;
 if v_order.status='paid' then return jsonb_build_object('id',v_order.id,'status','paid'); end if;
 if v_order.status<>'pending' then raise exception 'ORDER_NOT_PAYABLE'; end if;
 if nullif(btrim(p_payment_key),'') is null then raise exception 'PAYMENT_KEY_REQUIRED'; end if;
 select greatest(0,coalesce(nullif(value,'')::integer,5000)) into v_unit from public.app_settings where key='qr_sticker_unit_price';
 v_unit:=coalesce(v_unit,5000);
 select greatest(0,coalesce(nullif(value,'')::integer,3000)) into v_shipping from public.app_settings where key='qr_sticker_shipping_fee';
 v_shipping:=coalesce(v_shipping,3000);
 v_expected:=v_unit*v_order.quantity+v_shipping;
 if p_amount<>v_expected then raise exception 'PAYMENT_AMOUNT_MISMATCH'; end if;
 update public.qr_orders set status='paid',payment_key=p_payment_key,payment_method=nullif(btrim(p_payment_method),''),payment_amount=p_amount,paid_at=coalesce(paid_at,now()),updated_at=now() where id=v_order.id;
 return jsonb_build_object('id',v_order.id,'order_number',v_order.order_number,'status','paid','amount',p_amount);
end; $$;
revoke all on function public.record_qr_payment(uuid,text,text,integer) from public,anon;
grant execute on function public.record_qr_payment(uuid,text,text,integer) to authenticated;

create or replace function public.get_qr_order_checkout_for_payment(p_order_id uuid,p_user_id uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare o public.qr_orders; v_unit integer; v_shipping integer; v_total integer;
begin
 select * into o from public.qr_orders where id=p_order_id and user_id=p_user_id;
 if not found then raise exception 'ORDER_NOT_FOUND'; end if;
 if o.status<>'pending' then raise exception 'ORDER_NOT_PAYABLE'; end if;
 select greatest(0,coalesce(nullif(value,'')::integer,5000)) into v_unit from public.app_settings where key='qr_sticker_unit_price'; v_unit:=coalesce(v_unit,5000);
 select greatest(0,coalesce(nullif(value,'')::integer,3000)) into v_shipping from public.app_settings where key='qr_sticker_shipping_fee'; v_shipping:=coalesce(v_shipping,3000);
 v_total:=v_unit*o.quantity+v_shipping;
 return jsonb_build_object('id',o.id,'order_number',o.order_number,'quantity',o.quantity,'unit_price',v_unit,'shipping_fee',v_shipping,'total_amount',v_total,'status',o.status);
end; $$;
revoke all on function public.get_qr_order_checkout_for_payment(uuid,uuid) from public,anon,authenticated;

create or replace function public.record_qr_payment_for_user(p_order_id uuid,p_user_id uuid,p_payment_key text,p_payment_method text,p_amount integer)
returns jsonb language plpgsql security definer set search_path='' as $$
declare v_order public.qr_orders; v_expected integer; v_unit integer; v_shipping integer;
begin
 select * into v_order from public.qr_orders where id=p_order_id and user_id=p_user_id for update;
 if not found then raise exception 'ORDER_NOT_FOUND'; end if;
 if v_order.status='paid' then return jsonb_build_object('id',v_order.id,'status','paid'); end if;
 if v_order.status<>'pending' then raise exception 'ORDER_NOT_PAYABLE'; end if;
 select greatest(0,coalesce(nullif(value,'')::integer,5000)) into v_unit from public.app_settings where key='qr_sticker_unit_price'; v_unit:=coalesce(v_unit,5000);
 select greatest(0,coalesce(nullif(value,'')::integer,3000)) into v_shipping from public.app_settings where key='qr_sticker_shipping_fee'; v_shipping:=coalesce(v_shipping,3000);
 v_expected:=v_unit*v_order.quantity+v_shipping;
 if p_amount<>v_expected then raise exception 'PAYMENT_AMOUNT_MISMATCH'; end if;
 update public.qr_orders set status='paid',payment_key=p_payment_key,payment_method=nullif(btrim(p_payment_method),''),payment_amount=p_amount,paid_at=coalesce(paid_at,now()),updated_at=now() where id=v_order.id;
 return jsonb_build_object('id',v_order.id,'order_number',v_order.order_number,'status','paid','amount',p_amount);
end; $$;
revoke all on function public.record_qr_payment_for_user(uuid,uuid,text,text,integer) from public,anon,authenticated;
