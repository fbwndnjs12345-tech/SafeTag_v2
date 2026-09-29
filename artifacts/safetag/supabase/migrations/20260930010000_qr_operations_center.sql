-- SafeTag operations center: orders, reports, and admin audit logs.

create table if not exists public.qr_orders (
  id uuid primary key default gen_random_uuid(),
  order_number text not null unique,
  user_id uuid not null references public.users(id) on delete restrict,
  buyer_email text not null,
  quantity integer not null check (quantity between 1 and 500),
  status text not null default 'pending' check (status in ('pending','paid','preparing','shipped','delivered','cancelled')),
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  paid_at timestamptz,
  shipped_at timestamptz,
  delivered_at timestamptz,
  cancelled_at timestamptz,
  created_by uuid references public.users(id) on delete set null
);
create table if not exists public.qr_order_stickers (
  order_id uuid not null references public.qr_orders(id) on delete cascade,
  sticker_id uuid not null references public.qr_stickers(id) on delete restrict,
  created_at timestamptz not null default now(),
  primary key (order_id, sticker_id),
  unique (sticker_id)
);
create table if not exists public.admin_reports (
  id text primary key,
  report_type text not null,
  email text not null,
  message text not null,
  page_url text,
  status text not null default 'open' check (status in ('open','reviewing','resolved','dismissed')),
  admin_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  resolved_at timestamptz,
  resolved_by uuid references public.users(id) on delete set null
);
create table if not exists public.admin_audit_logs (
  id bigint generated always as identity primary key,
  actor_id uuid references public.users(id) on delete set null,
  action text not null,
  target_type text,
  target_id text,
  summary text not null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
alter table public.qr_orders enable row level security;
alter table public.qr_order_stickers enable row level security;
alter table public.admin_reports enable row level security;
alter table public.admin_audit_logs enable row level security;
revoke all on table public.qr_orders,public.qr_order_stickers,public.admin_reports,public.admin_audit_logs from public,anon,authenticated;
grant all on table public.qr_orders,public.qr_order_stickers,public.admin_reports,public.admin_audit_logs to service_role;
create index if not exists qr_orders_status_created_idx on public.qr_orders(status,created_at desc);
create index if not exists qr_orders_user_idx on public.qr_orders(user_id);
create index if not exists qr_order_stickers_sticker_idx on public.qr_order_stickers(sticker_id);
create index if not exists admin_reports_status_created_idx on public.admin_reports(status,created_at desc);
create index if not exists admin_audit_logs_created_idx on public.admin_audit_logs(created_at desc);
create index if not exists admin_audit_logs_target_idx on public.admin_audit_logs(target_type,target_id);

create or replace function public.admin_has_permission(p_permission text)
returns boolean language sql security definer set search_path='' stable as $$
  select (select auth.uid())='35d265d9-12e6-497c-bf5d-4ef389a94bfb'::uuid
    or exists(select 1 from public.admin_permissions ap where ap.user_id=(select auth.uid()) and ap.permission_key=p_permission);
$$;
revoke all on function public.admin_has_permission(text) from public,anon,authenticated;
grant execute on function public.admin_has_permission(text) to authenticated;

create or replace function public.admin_log_action(p_action text,p_target_type text,p_target_id text,p_summary text,p_metadata jsonb default '{}'::jsonb)
returns bigint language plpgsql security definer set search_path='' as $$
declare v_id bigint;
begin
  if (select auth.uid()) is null or not public.is_safetag_admin() then raise exception 'ADMIN_REQUIRED'; end if;
  insert into public.admin_audit_logs(actor_id,action,target_type,target_id,summary,metadata)
  values((select auth.uid()),left(btrim(p_action),100),nullif(left(btrim(p_target_type),50),''),nullif(left(btrim(p_target_id),200),''),left(btrim(p_summary),500),coalesce(p_metadata,'{}'::jsonb))
  returning id into v_id;
  return v_id;
end; $$;
revoke all on function public.admin_log_action(text,text,text,text,jsonb) from public,anon,authenticated;
grant execute on function public.admin_log_action(text,text,text,text,jsonb) to authenticated;

create or replace function public.admin_get_operations_summary()
returns jsonb language plpgsql security definer set search_path='' as $$
begin
  if not public.is_safetag_admin() or not public.admin_has_permission('dashboard.view') then raise exception 'ADMIN_FORBIDDEN'; end if;
  return jsonb_build_object(
    'users',(select count(*) from public.users),'active_users',(select count(*) from public.users where is_active),
    'items',(select count(*) from public.items),'active_items',(select count(*) from public.items where status='active'),
    'scans_24h',(select count(*) from public.scans where created_at>=now()-interval '24 hours'),
    'messages_24h',(select count(*) from public.messages where created_at>=now()-interval '24 hours'),
    'qr_available',(select count(*) from public.qr_stickers where status='available'),
    'qr_reserved',(select count(*) from public.qr_stickers where status='reserved'),
    'qr_delivered',(select count(*) from public.qr_stickers where status='delivered'),
    'qr_registered',(select count(*) from public.qr_stickers where status='registered'),
    'orders_open',(select count(*) from public.qr_orders where status in('pending','paid','preparing','shipped')),
    'reports_open',(select count(*) from public.admin_reports where status in('open','reviewing'))
  );
end; $$;
revoke all on function public.admin_get_operations_summary() from public,anon,authenticated;
grant execute on function public.admin_get_operations_summary() to authenticated;

create or replace function public.admin_create_qr_order(p_buyer_email text,p_quantity integer,p_note text default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare v_user_id uuid;v_order_id uuid;v_order_number text;v_ids uuid[];v_count integer;
begin
  if not public.is_safetag_admin() or not public.admin_has_permission('orders.manage') then raise exception 'ADMIN_FORBIDDEN'; end if;
  if p_quantity is null or p_quantity<1 or p_quantity>500 then raise exception 'INVALID_QUANTITY'; end if;
  select id into v_user_id from public.users where lower(email)=lower(btrim(p_buyer_email)) limit 1;
  if v_user_id is null then raise exception 'USER_NOT_FOUND'; end if;
  perform pg_advisory_xact_lock(hashtextextended('safetag_qr_order_inventory',0));
  select array_agg(id order by created_at asc),count(*) into v_ids,v_count from (
    select id,created_at from public.qr_stickers where status='available' order by created_at asc for update skip locked limit p_quantity
  ) x;
  if coalesce(v_count,0)<p_quantity then raise exception 'INSUFFICIENT_QR_STOCK'; end if;
  v_order_id:=gen_random_uuid();
  v_order_number:='STO-'||to_char(now() at time zone 'Asia/Seoul','YYYYMMDD')||'-'||upper(substr(replace(v_order_id::text,'-',''),1,8));
  insert into public.qr_orders(id,order_number,user_id,buyer_email,quantity,status,note,created_by)
  values(v_order_id,v_order_number,v_user_id,lower(btrim(p_buyer_email)),p_quantity,'pending',nullif(btrim(p_note),''),(select auth.uid()));
  insert into public.qr_order_stickers(order_id,sticker_id) select v_order_id,unnest(v_ids);
  update public.qr_stickers set status='reserved',assigned_at=null,user_id=null,item_id=null where id=any(v_ids);
  insert into public.admin_audit_logs(actor_id,action,target_type,target_id,summary,metadata)
  values((select auth.uid()),'order.create','qr_order',v_order_id::text,'QR 스티커 주문을 생성했습니다.',jsonb_build_object('order_number',v_order_number,'quantity',p_quantity,'buyer_email',lower(btrim(p_buyer_email))));
  return jsonb_build_object('id',v_order_id,'order_number',v_order_number,'status','pending','quantity',p_quantity,'buyer_email',lower(btrim(p_buyer_email)));
end; $$;
revoke all on function public.admin_create_qr_order(text,integer,text) from public,anon,authenticated;
grant execute on function public.admin_create_qr_order(text,integer,text) to authenticated;

create or replace function public.admin_update_qr_order_status(p_order_id uuid,p_status text,p_note text default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare v_order public.qr_orders;v_old text;
begin
  if not public.is_safetag_admin() or not public.admin_has_permission('orders.manage') then raise exception 'ADMIN_FORBIDDEN'; end if;
  if p_status not in('pending','paid','preparing','shipped','delivered','cancelled') then raise exception 'INVALID_ORDER_STATUS'; end if;
  select * into v_order from public.qr_orders where id=p_order_id for update;
  if not found then raise exception 'ORDER_NOT_FOUND'; end if;
  v_old:=v_order.status;
  if v_old='cancelled' and p_status<>'cancelled' then raise exception 'ORDER_ALREADY_CANCELLED'; end if;
  if v_old='delivered' and p_status<>'delivered' then raise exception 'ORDER_ALREADY_DELIVERED'; end if;
  if p_status='cancelled' and v_old not in('delivered','cancelled') then
    update public.qr_stickers s set status='available',user_id=null,item_id=null,assigned_at=null
    where s.id in(select sticker_id from public.qr_order_stickers where order_id=p_order_id) and s.status='reserved';
  end if;
  if p_status='paid' then update public.qr_orders set paid_at=coalesce(paid_at,now()) where id=p_order_id; end if;
  if p_status='shipped' then update public.qr_orders set shipped_at=coalesce(shipped_at,now()) where id=p_order_id; end if;
  if p_status='delivered' then
    update public.qr_stickers s set status='delivered',user_id=v_order.user_id,assigned_at=now()
    where s.id in(select sticker_id from public.qr_order_stickers where order_id=p_order_id) and s.status='reserved';
    update public.qr_orders set delivered_at=coalesce(delivered_at,now()) where id=p_order_id;
  end if;
  if p_status='cancelled' then update public.qr_orders set cancelled_at=coalesce(cancelled_at,now()) where id=p_order_id; end if;
  update public.qr_orders set status=p_status,note=coalesce(nullif(btrim(p_note),''),note),updated_at=now() where id=p_order_id;
  insert into public.admin_audit_logs(actor_id,action,target_type,target_id,summary,metadata)
  values((select auth.uid()),'order.status_change','qr_order',p_order_id::text,'QR 주문 상태를 변경했습니다.',jsonb_build_object('from',v_old,'to',p_status,'order_number',v_order.order_number));
  return jsonb_build_object('id',p_order_id,'order_number',v_order.order_number,'status',p_status);
end; $$;
revoke all on function public.admin_update_qr_order_status(uuid,text,text) from public,anon,authenticated;
grant execute on function public.admin_update_qr_order_status(uuid,text,text) to authenticated;

create or replace function public.admin_list_qr_orders(p_search text default '',p_status text default '',p_limit integer default 30,p_offset integer default 0)
returns table(id uuid,order_number text,buyer_email text,buyer_name text,quantity integer,status text,note text,created_at timestamptz,paid_at timestamptz,shipped_at timestamptz,delivered_at timestamptz)
language sql security definer set search_path='' stable as $$
  select o.id,o.order_number,o.buyer_email,u.full_name,o.quantity,o.status,o.note,o.created_at,o.paid_at,o.shipped_at,o.delivered_at
  from public.qr_orders o join public.users u on u.id=o.user_id
  where public.is_safetag_admin() and public.admin_has_permission('orders.view')
    and (nullif(btrim(p_status),'') is null or o.status=p_status)
    and (nullif(btrim(p_search),'') is null or o.order_number ilike '%'||btrim(p_search)||'%' or o.buyer_email ilike '%'||btrim(p_search)||'%' or coalesce(u.full_name,'') ilike '%'||btrim(p_search)||'%')
  order by o.created_at desc limit greatest(1,least(p_limit,100)) offset greatest(p_offset,0);
$$;
revoke all on function public.admin_list_qr_orders(text,text,integer,integer) from public,anon,authenticated;
grant execute on function public.admin_list_qr_orders(text,text,integer,integer) to authenticated;

create or replace function public.admin_list_reports(p_status text default '',p_search text default '',p_limit integer default 50,p_offset integer default 0)
returns table(id text,report_type text,email text,message text,page_url text,status text,admin_note text,created_at timestamptz,updated_at timestamptz,resolved_at timestamptz)
language sql security definer set search_path='' stable as $$
  select r.id,r.report_type,r.email,r.message,r.page_url,r.status,r.admin_note,r.created_at,r.updated_at,r.resolved_at
  from public.admin_reports r
  where public.is_safetag_admin() and public.admin_has_permission('reports.view')
    and (nullif(btrim(p_status),'') is null or r.status=p_status)
    and (nullif(btrim(p_search),'') is null or r.id ilike '%'||btrim(p_search)||'%' or r.email ilike '%'||btrim(p_search)||'%' or r.message ilike '%'||btrim(p_search)||'%')
  order by r.created_at desc limit greatest(1,least(p_limit,100)) offset greatest(p_offset,0);
$$;
revoke all on function public.admin_list_reports(text,text,integer,integer) from public,anon,authenticated;
grant execute on function public.admin_list_reports(text,text,integer,integer) to authenticated;

create or replace function public.admin_update_report(p_id text,p_status text,p_admin_note text default null)
returns jsonb language plpgsql security definer set search_path='' as $$
begin
  if not public.is_safetag_admin() or not public.admin_has_permission('reports.manage') then raise exception 'ADMIN_FORBIDDEN'; end if;
  if p_status not in('open','reviewing','resolved','dismissed') then raise exception 'INVALID_REPORT_STATUS'; end if;
  update public.admin_reports set status=p_status,admin_note=nullif(btrim(p_admin_note),''),resolved_at=case when p_status in('resolved','dismissed') then coalesce(resolved_at,now()) else null end,resolved_by=case when p_status in('resolved','dismissed') then (select auth.uid()) else null end,updated_at=now() where id=p_id;
  if not found then raise exception 'REPORT_NOT_FOUND'; end if;
  insert into public.admin_audit_logs(actor_id,action,target_type,target_id,summary,metadata)
  values((select auth.uid()),'report.status_change','report',p_id,'신고 상태를 변경했습니다.',jsonb_build_object('status',p_status));
  return jsonb_build_object('id',p_id,'status',p_status);
end; $$;
revoke all on function public.admin_update_report(text,text,text) from public,anon,authenticated;
grant execute on function public.admin_update_report(text,text,text) to authenticated;

create or replace function public.admin_list_audit_logs(p_search text default '',p_limit integer default 50,p_offset integer default 0)
returns table(id bigint,actor_id uuid,actor_email text,action text,target_type text,target_id text,summary text,metadata jsonb,created_at timestamptz)
language sql security definer set search_path='' stable as $$
  select l.id,l.actor_id,u.email,l.action,l.target_type,l.target_id,l.summary,l.metadata,l.created_at
  from public.admin_audit_logs l left join public.users u on u.id=l.actor_id
  where public.is_safetag_admin() and public.admin_has_permission('audit.view')
    and (nullif(btrim(p_search),'') is null or l.action ilike '%'||btrim(p_search)||'%' or l.summary ilike '%'||btrim(p_search)||'%' or coalesce(u.email,'') ilike '%'||btrim(p_search)||'%')
  order by l.created_at desc limit greatest(1,least(p_limit,100)) offset greatest(p_offset,0);
$$;
revoke all on function public.admin_list_audit_logs(text,integer,integer) from public,anon,authenticated;
grant execute on function public.admin_list_audit_logs(text,integer,integer) to authenticated;
