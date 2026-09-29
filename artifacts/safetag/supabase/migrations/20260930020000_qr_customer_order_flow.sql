-- SafeTag customer QR sticker order flow.
alter table public.qr_orders
  add column if not exists recipient_name text,
  add column if not exists recipient_phone text,
  add column if not exists postal_code text,
  add column if not exists address text,
  add column if not exists address_detail text;

create index if not exists qr_orders_user_created_idx on public.qr_orders(user_id, created_at desc);

create or replace function public.create_qr_order(
  p_quantity integer,p_recipient_name text,p_recipient_phone text,p_postal_code text,p_address text,p_address_detail text default null
) returns jsonb language plpgsql security definer set search_path='' as $$
declare v_user_id uuid := (select auth.uid()); v_order_id uuid; v_order_number text; v_ids uuid[]; v_count integer; v_email text;
begin
  if v_user_id is null then raise exception 'AUTH_REQUIRED'; end if;
  if p_quantity is null or p_quantity < 1 or p_quantity > 20 then raise exception 'INVALID_QUANTITY'; end if;
  if nullif(btrim(p_recipient_name),'') is null or nullif(btrim(p_recipient_phone),'') is null or nullif(btrim(p_postal_code),'') is null or nullif(btrim(p_address),'') is null then raise exception 'DELIVERY_INFO_REQUIRED'; end if;
  select email into v_email from public.users where id=v_user_id;
  if v_email is null then raise exception 'USER_NOT_FOUND'; end if;
  perform pg_advisory_xact_lock(hashtextextended('safetag_qr_order_inventory',0));
  select array_agg(id order by created_at asc),count(*) into v_ids,v_count from (
    select id,created_at from public.qr_stickers where status='available' order by created_at asc for update skip locked limit p_quantity
  ) x;
  if coalesce(v_count,0) < p_quantity then raise exception 'INSUFFICIENT_QR_STOCK'; end if;
  v_order_id:=gen_random_uuid();
  v_order_number:='STO-'||to_char(now() at time zone 'Asia/Seoul','YYYYMMDD')||'-'||upper(substr(replace(v_order_id::text,'-',''),1,8));
  insert into public.qr_orders(id,order_number,user_id,buyer_email,quantity,status,recipient_name,recipient_phone,postal_code,address,address_detail)
  values(v_order_id,v_order_number,v_user_id,lower(v_email),p_quantity,'pending',btrim(p_recipient_name),btrim(p_recipient_phone),btrim(p_postal_code),btrim(p_address),nullif(btrim(p_address_detail),''));
  insert into public.qr_order_stickers(order_id,sticker_id) select v_order_id,unnest(v_ids);
  update public.qr_stickers set status='reserved',assigned_at=null,user_id=null,item_id=null where id=any(v_ids);
  return jsonb_build_object('id',v_order_id,'order_number',v_order_number,'status','pending','quantity',p_quantity);
end; $$;
revoke all on function public.create_qr_order(integer,text,text,text,text,text) from public,anon,authenticated;
grant execute on function public.create_qr_order(integer,text,text,text,text,text) to authenticated;

create or replace function public.list_my_qr_orders()
returns table(id uuid,order_number text,quantity integer,status text,created_at timestamptz,paid_at timestamptz,shipped_at timestamptz,delivered_at timestamptz,recipient_name text,recipient_phone text,postal_code text,address text,address_detail text)
language sql security definer set search_path='' stable as $$
  select o.id,o.order_number,o.quantity,o.status,o.created_at,o.paid_at,o.shipped_at,o.delivered_at,o.recipient_name,o.recipient_phone,o.postal_code,o.address,o.address_detail
  from public.qr_orders o where o.user_id=(select auth.uid()) order by o.created_at desc limit 50;
$$;
revoke all on function public.list_my_qr_orders() from public,anon,authenticated;
grant execute on function public.list_my_qr_orders() to authenticated;
