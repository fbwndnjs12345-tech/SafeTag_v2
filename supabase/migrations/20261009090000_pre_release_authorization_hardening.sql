
-- 2026-10-09 pre-release authorization hardening.
-- Replace membership-only support policies with granular support permissions.
drop policy if exists "Admins can delete FAQs" on public.support_faqs;
drop policy if exists "Admins can insert FAQs" on public.support_faqs;
drop policy if exists "Admins can update FAQs" on public.support_faqs;
drop policy if exists "Users and admins can view FAQs" on public.support_faqs;
create policy "Users and permitted admins can view FAQs" on public.support_faqs
  for select to anon, authenticated
  using (
    is_published = true
    or public.admin_has_permission('messages.view')
  );
create policy "Permitted admins can insert FAQs" on public.support_faqs
  for insert to authenticated
  with check (public.admin_has_permission('messages.manage'));
create policy "Permitted admins can update FAQs" on public.support_faqs
  for update to authenticated
  using (public.admin_has_permission('messages.manage'))
  with check (public.admin_has_permission('messages.manage'));
create policy "Permitted admins can delete FAQs" on public.support_faqs
  for delete to authenticated
  using (public.admin_has_permission('messages.manage'));

drop policy if exists "Admins can create ticket replies" on public.support_replies;
drop policy if exists "Users and admins can view ticket replies" on public.support_replies;
create policy "Permitted admins can create ticket replies" on public.support_replies
  for insert to authenticated
  with check (
    auth.uid() = admin_user_id
    and public.admin_has_permission('messages.manage')
  );
create policy "Users and permitted admins can view ticket replies" on public.support_replies
  for select to authenticated
  using (
    exists (
      select 1 from public.support_tickets t
      where t.id = support_replies.ticket_id
        and t.user_id = auth.uid()
    )
    or public.admin_has_permission('messages.view')
  );

drop policy if exists "Admins can update support tickets" on public.support_tickets;
drop policy if exists "Users and admins can view support tickets" on public.support_tickets;
create policy "Permitted admins can update support tickets" on public.support_tickets
  for update to authenticated
  using (public.admin_has_permission('messages.manage'))
  with check (public.admin_has_permission('messages.manage'));
create policy "Users and permitted admins can view support tickets" on public.support_tickets
  for select to authenticated
  using (
    auth.uid() = user_id
    or public.admin_has_permission('messages.view')
  );

-- Granular authorization: final admins inherit all permissions without a hard-coded user UUID.
create or replace function public.admin_has_permission(p_permission text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.is_safetag_final_admin()
    or exists (
      select 1
      from public.admin_permissions ap
      where ap.user_id = auth.uid()
        and ap.permission_key = p_permission
    );
$$;
revoke all on function public.admin_has_permission(text) from public, anon, authenticated;
grant execute on function public.admin_has_permission(text) to authenticated;

create or replace function public.is_safetag_admin_permission(p_permission text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.admin_has_permission(p_permission);
$$;
revoke all on function public.is_safetag_admin_permission(text) from public, anon, authenticated;
grant execute on function public.is_safetag_admin_permission(text) to authenticated;

create or replace function public.admin_set_final_admin(p_user_id uuid, p_is_final_admin boolean)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_current_final_count integer;
begin
  if not public.is_safetag_final_admin() then
    raise exception 'Not authorized';
  end if;
  if p_user_id is null then raise exception 'User ID is required'; end if;
  if not exists (select 1 from public.admins where user_id = p_user_id) then
    raise exception 'Administrator not found';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('safetag_admin_final_role', 0));
  if coalesce(p_is_final_admin, false) = false then
    select count(*) into v_current_final_count from public.admins where is_final_admin = true;
    if v_current_final_count <= 1 and exists (select 1 from public.admins where user_id=p_user_id and is_final_admin=true) then
      raise exception 'The last final administrator cannot be demoted';
    end if;
  end if;
  update public.admins
  set is_final_admin = coalesce(p_is_final_admin, false)
  where user_id = p_user_id;
  return true;
end;
$$;
revoke all on function public.admin_set_final_admin(uuid,boolean) from public, anon, authenticated;
grant execute on function public.admin_set_final_admin(uuid,boolean) to authenticated;

create or replace function public.admin_get_permissions(p_user_id uuid)
returns table(permission_key text)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_safetag_final_admin() then
    raise exception 'Not authorized';
  end if;
  return query
    select ap.permission_key
    from public.admin_permissions ap
    where ap.user_id = p_user_id
    order by ap.permission_key;
end;
$$;
revoke all on function public.admin_get_permissions(uuid) from public, anon, authenticated;
grant execute on function public.admin_get_permissions(uuid) to authenticated;

create or replace function public.admin_set_permissions(p_user_id uuid, p_permissions text[])
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  allowed text[] := array[
    'dashboard.view','users.view','users.manage','items.view','items.manage',
    'scans.view','scans.manage','messages.view','messages.manage',
    'maintenance.view','maintenance.manage','settings.view','settings.manage',
    'admins.view','admins.add','admins.remove','admins.permissions','admins.final',
    'qr.view','qr.manage','orders.view','orders.manage','reports.view','reports.manage','audit.view'
  ];
  permission_key text;
begin
  if not public.is_safetag_final_admin() then raise exception 'Not authorized'; end if;
  if not exists(select 1 from public.admins where user_id=p_user_id) then raise exception 'Administrator not found'; end if;
  if p_user_id is null then raise exception 'User ID is required'; end if;
  foreach permission_key in array coalesce(p_permissions,array[]::text[]) loop
    if not (permission_key = any(allowed)) then raise exception 'Invalid permission'; end if;
  end loop;
  p_permissions := array(
    select permission_key from unnest(coalesce(p_permissions,array[]::text[])) x(permission_key)
    where permission_key = any(allowed)
      and (
        permission_key not in ('users.manage','items.manage','scans.manage','messages.manage','maintenance.manage','settings.manage','admins.add','admins.remove','admins.permissions','admins.final','qr.manage','orders.manage','reports.manage')
        or (permission_key='users.manage' and 'users.view'=any(coalesce(p_permissions,array[]::text[])))
        or (permission_key='items.manage' and 'items.view'=any(coalesce(p_permissions,array[]::text[])))
        or (permission_key='scans.manage' and 'scans.view'=any(coalesce(p_permissions,array[]::text[])))
        or (permission_key='messages.manage' and 'messages.view'=any(coalesce(p_permissions,array[]::text[])))
        or (permission_key='maintenance.manage' and 'maintenance.view'=any(coalesce(p_permissions,array[]::text[])))
        or (permission_key='settings.manage' and 'settings.view'=any(coalesce(p_permissions,array[]::text[])))
        or (permission_key in ('admins.add','admins.remove','admins.permissions','admins.final') and 'admins.view'=any(coalesce(p_permissions,array[]::text[])))
        or (permission_key='qr.manage' and 'qr.view'=any(coalesce(p_permissions,array[]::text[])))
        or (permission_key='orders.manage' and 'orders.view'=any(coalesce(p_permissions,array[]::text[])))
        or (permission_key='reports.manage' and 'reports.view'=any(coalesce(p_permissions,array[]::text[])))
        or permission_key='audit.view'
      )
  );
  delete from public.admin_permissions where user_id=p_user_id;
  insert into public.admin_permissions(user_id,permission_key)
  select p_user_id,x.permission_key
  from unnest(coalesce(p_permissions,array[]::text[])) x(permission_key)
  on conflict do nothing;
  return true;
end;
$$;
revoke all on function public.admin_set_permissions(uuid,text[]) from public, anon, authenticated;
grant execute on function public.admin_set_permissions(uuid,text[]) to authenticated;

-- Remove the remaining root-UUID bypasses from active QR management functions.
create or replace function public.admin_assign_qr_sticker(p_id uuid, p_email text)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare v_user_id uuid; v_row jsonb;
begin
  if not public.admin_has_permission('qr.manage') then raise exception 'Not authorized'; end if;
  select u.id into v_user_id from public.users u where lower(trim(u.email))=lower(trim(p_email)) limit 1;
  if v_user_id is null then raise exception 'USER_NOT_FOUND'; end if;
  update public.qr_stickers set status='delivered',user_id=v_user_id,assigned_at=coalesce(assigned_at,now()),item_id=null,registered_at=null
  where id=p_id and status in ('available','reserved','delivered');
  if not found then raise exception 'QR_STICKER_NOT_ASSIGNABLE'; end if;
  select to_jsonb(x) into v_row from (
    select s.id,s.qr_token,s.status,s.item_id,s.user_id,s.created_at,s.assigned_at,s.registered_at,
           i.name item_name,u.email user_email,u.full_name user_name
    from public.qr_stickers s left join public.items i on i.id=s.item_id left join public.users u on u.id=s.user_id
    where s.id=p_id limit 1
  ) x;
  return v_row;
end; $$;
revoke all on function public.admin_assign_qr_sticker(uuid,text) from public,anon,authenticated;
grant execute on function public.admin_assign_qr_sticker(uuid,text) to authenticated;

create or replace function public.admin_assign_qr_sticker_for_sale(p_id uuid,p_email text,p_product_type text default 'sticker')
returns jsonb language plpgsql security definer set search_path=''
as $$
declare v_user_id uuid; v_row jsonb;
begin
  if not public.admin_has_permission('qr.manage') then raise exception 'Not authorized'; end if;
  if p_product_type not in ('sticker','png') then raise exception 'INVALID_PRODUCT_TYPE'; end if;
  select u.id into v_user_id from public.users u where lower(trim(u.email))=lower(trim(p_email)) limit 1;
  if v_user_id is null then raise exception 'USER_NOT_FOUND'; end if;
  update public.qr_stickers set status='delivered',user_id=v_user_id,product_type=p_product_type,assigned_at=coalesce(assigned_at,now()),item_id=null,registered_at=null,asset_email_sent_at=null
  where id=p_id and status in ('available','reserved','delivered');
  if not found then raise exception 'QR_STICKER_NOT_ASSIGNABLE'; end if;
  select to_jsonb(x) into v_row from (
    select s.id,s.qr_token,s.status,s.product_type,s.item_id,s.user_id,s.created_at,s.assigned_at,s.registered_at,s.asset_email_sent_at,
           i.name item_name,u.email user_email,u.full_name user_name
    from public.qr_stickers s left join public.items i on i.id=s.item_id left join public.users u on u.id=s.user_id
    where s.id=p_id limit 1
  ) x;
  return v_row;
end; $$;
revoke all on function public.admin_assign_qr_sticker_for_sale(uuid,text,text) from public,anon,authenticated;
grant execute on function public.admin_assign_qr_sticker_for_sale(uuid,text,text) to authenticated;

create or replace function public.admin_mark_qr_asset_email_sent(p_id uuid)
returns boolean language plpgsql security definer set search_path=''
as $$
begin
  if not public.admin_has_permission('qr.manage') then raise exception 'Not authorized'; end if;
  update public.qr_stickers set asset_email_sent_at=now() where id=p_id;
  return found;
end; $$;
revoke all on function public.admin_mark_qr_asset_email_sent(uuid) from public,anon,authenticated;
grant execute on function public.admin_mark_qr_asset_email_sent(uuid) to authenticated;

create or replace function public.admin_get_qr_sticker(p_id uuid)
returns jsonb language plpgsql stable security definer set search_path=''
as $$
declare v_row jsonb;
begin
  if not public.admin_has_permission('qr.view') then raise exception 'Not authorized'; end if;
  select to_jsonb(x) into v_row from (
    select s.id,s.qr_token,s.status,s.product_type,s.item_id,s.user_id,s.created_at,s.assigned_at,s.registered_at,s.asset_email_sent_at,
           i.name item_name,u.email user_email,u.full_name user_name
    from public.qr_stickers s left join public.items i on i.id=s.item_id left join public.users u on u.id=s.user_id
    where s.id=p_id limit 1
  ) x;
  return v_row;
end; $$;
revoke all on function public.admin_get_qr_sticker(uuid) from public,anon,authenticated;
grant execute on function public.admin_get_qr_sticker(uuid) to authenticated;

create or replace function public.admin_qr_stickers(p_page integer default 0,p_page_size integer default 25,p_search text default '',p_status text default '')
returns jsonb language plpgsql stable security definer set search_path=''
as $$
declare v_offset integer:=greatest(coalesce(p_page,0),0)*least(greatest(coalesce(p_page_size,25),1),100); v_size integer:=least(greatest(coalesce(p_page_size,25),1),100); v_search text:=lower(trim(coalesce(p_search,''))); v_status text:=trim(coalesce(p_status,'')); v_total bigint; v_rows jsonb;
begin
  if not public.admin_has_permission('qr.view') then raise exception 'Not authorized'; end if;
  select count(*) into v_total from public.qr_stickers s left join public.items i on i.id=s.item_id left join public.users u on u.id=s.user_id
  where (v_status='' or s.status=v_status) and (v_search='' or lower(s.qr_token::text) like '%'||v_search||'%' or lower(coalesce(i.name,'')) like '%'||v_search||'%' or lower(coalesce(u.email,'')) like '%'||v_search||'%');
  select coalesce(jsonb_agg(to_jsonb(x) order by x.created_at desc),'[]'::jsonb) into v_rows from (
    select s.id,s.qr_token,s.status,s.product_type,s.item_id,s.user_id,s.created_at,s.assigned_at,s.registered_at,s.asset_email_sent_at,i.name item_name,u.email user_email,u.full_name user_name
    from public.qr_stickers s left join public.items i on i.id=s.item_id left join public.users u on u.id=s.user_id
    where (v_status='' or s.status=v_status) and (v_search='' or lower(s.qr_token::text) like '%'||v_search||'%' or lower(coalesce(i.name,'')) like '%'||v_search||'%' or lower(coalesce(u.email,'')) like '%'||v_search||'%')
    order by s.created_at desc offset v_offset limit v_size
  ) x;
  return jsonb_build_object('rows',v_rows,'total',v_total);
end; $$;
revoke all on function public.admin_qr_stickers(integer,integer,text,text) from public,anon,authenticated;
grant execute on function public.admin_qr_stickers(integer,integer,text,text) to authenticated;

create or replace function public.admin_reset_qr_sticker(p_id uuid)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare v_new_token uuid:=gen_random_uuid(); v_item_id uuid; v_row jsonb;
begin
  if not public.admin_has_permission('qr.manage') then raise exception 'Not authorized'; end if;
  select item_id into v_item_id from public.qr_stickers where id=p_id for update;
  if v_item_id is null and not exists(select 1 from public.qr_stickers where id=p_id) then raise exception 'QR_STICKER_NOT_FOUND'; end if;
  perform set_config('safetag.internal_system','1',true);
  if v_item_id is not null then update public.items set qr_token=v_new_token,updated_at=now() where id=v_item_id; end if;
  update public.qr_stickers set qr_token=v_new_token where id=p_id returning to_jsonb(qr_stickers.*) into v_row;
  if not found then raise exception 'QR_STICKER_NOT_FOUND'; end if;
  return v_row;
end; $$;
revoke all on function public.admin_reset_qr_sticker(uuid) from public,anon,authenticated;
grant execute on function public.admin_reset_qr_sticker(uuid) to authenticated;

create or replace function public.admin_set_qr_sticker_status(p_id uuid,p_status text)
returns boolean language plpgsql security definer set search_path=''
as $$
begin
  if not public.admin_has_permission('qr.manage') then raise exception 'Not authorized'; end if;
  if p_status not in ('available','reserved','retired') then raise exception 'USE_ASSIGN_FOR_DELIVERY'; end if;
  update public.qr_stickers set status=p_status,user_id=null,item_id=null,assigned_at=null,registered_at=null
  where id=p_id and status<>'registered';
  return found;
end; $$;
revoke all on function public.admin_set_qr_sticker_status(uuid,text) from public,anon,authenticated;
grant execute on function public.admin_set_qr_sticker_status(uuid,text) to authenticated;

create or replace function public.admin_generate_qr_stickers(p_count integer)
returns integer language plpgsql security definer set search_path=''
as $$
declare v_count integer:=least(greatest(coalesce(p_count,0),0),500);
begin
  if not public.admin_has_permission('qr.manage') then raise exception 'Not authorized'; end if;
  if v_count<1 then raise exception 'INVALID_COUNT'; end if;
  insert into public.qr_stickers(status) select 'available' from generate_series(1,v_count);
  return v_count;
end; $$;
revoke all on function public.admin_generate_qr_stickers(integer) from public,anon,authenticated;
grant execute on function public.admin_generate_qr_stickers(integer) to authenticated;
