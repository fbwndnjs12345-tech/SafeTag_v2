alter table public.notifications add column if not exists action_url text;

create table if not exists public.admin_announcements (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  body text not null,
  action_url text,
  created_by uuid not null references public.users(id),
  recipient_count integer not null default 0,
  created_at timestamptz not null default now(),
  constraint admin_announcements_title_len check (char_length(btrim(title)) between 1 and 120),
  constraint admin_announcements_body_len check (char_length(btrim(body)) between 1 and 2000),
  constraint admin_announcements_url_len check (action_url is null or char_length(action_url) <= 500)
);
alter table public.admin_announcements enable row level security;
drop policy if exists "Admins can view announcements" on public.admin_announcements;
create policy "Admins can view announcements" on public.admin_announcements for select to authenticated using ((select public.is_safetag_admin()));
create index if not exists admin_announcements_created_at_idx on public.admin_announcements(created_at desc);
revoke all on public.admin_announcements from anon, authenticated;
grant select on public.admin_announcements to authenticated;

create or replace function public.notify_admins_of_event()
returns trigger language plpgsql security definer set search_path=public,pg_catalog as $$
declare v_title text; v_body text; v_type text; v_url text := '/admin'; v_target uuid;
begin
  if tg_op <> 'INSERT' then return new; end if;
  if tg_table_name = 'users' then
    v_type:='admin_user_signup'; v_title:='새 사용자가 가입했습니다'; v_body:=coalesce(nullif(btrim(new.full_name),''),new.email,'새 사용자')||'님이 SafeTag에 가입했습니다.'; v_target:=new.id; v_url:='/admin/users/'||new.id::text;
  elsif tg_table_name = 'items' then
    v_type:='admin_item_registered'; v_title:='새 물품이 등록되었습니다'; v_body:=coalesce(nullif(btrim(new.name),''),'새 물품')||'이 등록되었습니다.'; v_target:=new.id; v_url:='/admin/items/'||new.id::text;
  elsif tg_table_name = 'support_tickets' then
    v_type:='admin_support_ticket'; v_title:='새 고객센터 문의가 접수되었습니다'; v_body:=coalesce(nullif(btrim(new.subject),''),'새 문의')||' 문의가 접수되었습니다.'; v_target:=new.id; v_url:='/admin/support';
  elsif tg_table_name = 'qr_orders' then
    v_type:='admin_qr_order'; v_title:='새 QR 스티커 주문이 접수되었습니다'; v_body:='새 주문을 확인해 주세요.'; v_target:=new.id; v_url:='/admin/orders';
  else return new; end if;
  insert into public.notifications(user_id,type,title,body,action_url)
  select a.user_id,v_type,v_title,v_body,v_url from public.admins a where a.user_id is not null and a.user_id<>v_target;
  return new;
exception when others then raise warning 'SafeTag admin notification failed: %',sqlerrm; return new;
end; $$;
revoke all on function public.notify_admins_of_event() from public,anon,authenticated;
drop trigger if exists trg_notify_admins_new_user on public.users;
create trigger trg_notify_admins_new_user after insert on public.users for each row execute function public.notify_admins_of_event();
drop trigger if exists trg_notify_admins_new_item on public.items;
create trigger trg_notify_admins_new_item after insert on public.items for each row execute function public.notify_admins_of_event();
drop trigger if exists trg_notify_admins_new_support_ticket on public.support_tickets;
create trigger trg_notify_admins_new_support_ticket after insert on public.support_tickets for each row execute function public.notify_admins_of_event();
drop trigger if exists trg_notify_admins_new_qr_order on public.qr_orders;
create trigger trg_notify_admins_new_qr_order after insert on public.qr_orders for each row execute function public.notify_admins_of_event();

create or replace function public.admin_send_broadcast(p_title text,p_body text,p_action_url text default null)
returns jsonb language plpgsql security definer set search_path=public,pg_catalog as $$
declare v_admin uuid:=auth.uid(); v_id uuid; v_count integer:=0;
begin
  if v_admin is null or not public.is_safetag_admin() or not public.admin_has_permission('settings.manage') then raise exception 'ADMIN_FORBIDDEN'; end if;
  if char_length(btrim(coalesce(p_title,'')))<1 or char_length(btrim(p_title))>120 then raise exception 'INVALID_TITLE'; end if;
  if char_length(btrim(coalesce(p_body,'')))<1 or char_length(btrim(p_body))>2000 then raise exception 'INVALID_BODY'; end if;
  if p_action_url is not null and char_length(p_action_url)>500 then raise exception 'INVALID_ACTION_URL'; end if;
  insert into public.admin_announcements(title,body,action_url,created_by) values(btrim(p_title),btrim(p_body),nullif(btrim(p_action_url),''),v_admin) returning id into v_id;
  insert into public.notifications(user_id,type,title,body,action_url)
    select u.id,'announcement',btrim(p_title),btrim(p_body),nullif(btrim(p_action_url),'') from public.users u where u.is_active=true;
  get diagnostics v_count=row_count;
  update public.admin_announcements set recipient_count=v_count where id=v_id;
  insert into public.admin_audit_logs(actor_id,action,target_type,target_id,summary,metadata)
    values(v_admin,'announcement.broadcast','announcement',v_id,btrim(p_title),jsonb_build_object('recipient_count',v_count,'action_url',nullif(btrim(p_action_url),'')));
  return jsonb_build_object('id',v_id,'recipient_count',v_count);
end; $$;
revoke all on function public.admin_send_broadcast(text,text,text) from public,anon,authenticated;
grant execute on function public.admin_send_broadcast(text,text,text) to authenticated;

drop policy if exists "Users can view accessible notifications" on public.notifications;
create policy "Users can view accessible notifications" on public.notifications for select to authenticated using (((select auth.uid())=user_id) or (select public.is_safetag_admin()));