-- Harden the existing Service Feature system.
-- Adds item sharing control, enforces user overrides at DB level,
-- protects public QR lookup, and prevents stale scheduled recovery.

insert into public.service_features (feature_key, feature_name, enabled, mode, maintenance_message)
values ('item_share', '물품 공유', true, 'ON', '현재 물품 공유 기능을 점검하고 있습니다. 잠시 후 다시 이용해주세요.')
on conflict (feature_key) do nothing;

create or replace function public.is_service_feature_write_allowed(p_feature_key text, p_user_id uuid default auth.uid())
returns boolean language sql security definer stable set search_path = '' as $$
  select coalesce((public.get_effective_service_feature(p_feature_key, p_user_id)->>'mode') = 'ON', true);
$$;
revoke all on function public.is_service_feature_write_allowed(text, uuid) from public;
grant execute on function public.is_service_feature_write_allowed(text, uuid) to anon, authenticated;

create or replace function public.guard_service_feature_writes()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if public.is_safetag_admin() then if TG_OP = 'DELETE' then return old; else return new; end if; end if;
  if TG_TABLE_NAME = 'items' then
    if TG_OP = 'INSERT' and not public.is_service_feature_write_allowed('item_create') then raise exception 'SERVICE_FEATURE_DISABLED:item_create'; end if;
    if TG_OP = 'DELETE' and not public.is_service_feature_write_allowed('item_delete') then raise exception 'SERVICE_FEATURE_DISABLED:item_delete'; end if;
    if TG_OP = 'UPDATE' then
      if (new.qr_token is distinct from old.qr_token or new.qr_active is distinct from old.qr_active or new.qr_design is distinct from old.qr_design) and not public.is_service_feature_write_allowed('qr_manage') then raise exception 'SERVICE_FEATURE_DISABLED:qr_manage'; end if;
      if (new.name is distinct from old.name or new.description is distinct from old.description or new.category is distinct from old.category or new.brand is distinct from old.brand or new.color is distinct from old.color or new.status is distinct from old.status or new.image_url is distinct from old.image_url) and new.user_id is not distinct from old.user_id and not public.is_service_feature_write_allowed('item_update') then raise exception 'SERVICE_FEATURE_DISABLED:item_update'; end if;
    end if;
  elsif TG_TABLE_NAME = 'scans' and TG_OP = 'INSERT' and not public.is_service_feature_write_allowed('qr_scan') then raise exception 'SERVICE_FEATURE_DISABLED:qr_scan';
  elsif TG_TABLE_NAME = 'messages' and TG_OP = 'INSERT' and not public.is_service_feature_write_allowed('messages') then raise exception 'SERVICE_FEATURE_DISABLED:messages';
  elsif TG_TABLE_NAME = 'item_transfer_requests' and not public.is_service_feature_write_allowed('item_transfer') then raise exception 'SERVICE_FEATURE_DISABLED:item_transfer';
  elsif TG_TABLE_NAME = 'item_share_requests' and not public.is_service_feature_write_allowed('item_share') then raise exception 'SERVICE_FEATURE_DISABLED:item_share';
  elsif TG_TABLE_NAME = 'item_members' and not public.is_service_feature_write_allowed('item_share') then raise exception 'SERVICE_FEATURE_DISABLED:item_share';
  end if;
  if TG_OP = 'DELETE' then return old; else return new; end if;
end;
$$;

drop trigger if exists trg_service_feature_share_requests on public.item_share_requests;
create trigger trg_service_feature_share_requests before insert or update or delete on public.item_share_requests for each row execute function public.guard_service_feature_writes();
drop trigger if exists trg_service_feature_item_members on public.item_members;
create trigger trg_service_feature_item_members before insert or update or delete on public.item_members for each row execute function public.guard_service_feature_writes();

create or replace function public.admin_upsert_service_feature_user_override(p_feature_key text,p_user_id uuid,p_mode text,p_admin_reason text default null,p_user_message text default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare result_row public.service_feature_user_overrides;
begin
  if not public.is_safetag_final_admin() then raise exception 'Not authorized'; end if;
  if p_mode not in ('ON','READ_ONLY','OFF') then raise exception 'Invalid service feature mode'; end if;
  if not exists (select 1 from public.service_features where feature_key=p_feature_key) then raise exception 'Unknown service feature'; end if;
  if not exists (select 1 from public.users where id=p_user_id) then raise exception 'User not found'; end if;
  if length(coalesce(p_admin_reason,'')) > 5000 or length(coalesce(p_user_message,'')) > 5000 then raise exception 'Invalid service feature message'; end if;
  insert into public.service_feature_user_overrides(feature_key,user_id,mode,admin_reason,user_message,updated_at,updated_by)
  values(p_feature_key,p_user_id,p_mode,nullif(btrim(p_admin_reason),''),nullif(btrim(p_user_message),''),now(),auth.uid())
  on conflict (feature_key,user_id) do update set mode=excluded.mode,admin_reason=excluded.admin_reason,user_message=excluded.user_message,updated_at=now(),updated_by=auth.uid()
  returning * into result_row;
  return jsonb_build_object('feature_key',result_row.feature_key,'user_id',result_row.user_id,'mode',result_row.mode,'admin_reason',result_row.admin_reason,'user_message',result_row.user_message,'updated_at',result_row.updated_at,'updated_by',result_row.updated_by);
end;
$$;
create or replace function public.admin_delete_service_feature_user_override(p_feature_key text,p_user_id uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_safetag_final_admin() then raise exception 'Not authorized'; end if;
  delete from public.service_feature_user_overrides where feature_key=p_feature_key and user_id=p_user_id; return found;
end;
$$;
create or replace function public.admin_get_service_feature_user_overrides(p_user_id uuid)
returns table(feature_key text,mode text,admin_reason text,user_message text,updated_at timestamptz,updated_by uuid)
language sql security definer stable set search_path = '' as $$
  select o.feature_key,o.mode,o.admin_reason,o.user_message,o.updated_at,o.updated_by from public.service_feature_user_overrides o where public.is_safetag_admin() and o.user_id=p_user_id order by o.feature_key;
$$;
revoke all on function public.admin_upsert_service_feature_user_override(text,uuid,text,text,text) from public,anon;
grant execute on function public.admin_upsert_service_feature_user_override(text,uuid,text,text,text) to authenticated;
revoke all on function public.admin_delete_service_feature_user_override(text,uuid) from public,anon;
grant execute on function public.admin_delete_service_feature_user_override(text,uuid) to authenticated;
revoke all on function public.admin_get_service_feature_user_overrides(uuid) from public,anon;
grant execute on function public.admin_get_service_feature_user_overrides(uuid) to authenticated;

create or replace function public.admin_update_service_feature(p_feature_key text,p_mode text,p_message text default null,p_expected_recovery_at timestamptz default null,p_schedule_mode text default null,p_schedule_start_at timestamptz default null,p_schedule_end_at timestamptz default null,p_schedule_message text default null,p_reason text default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare oldmode text; has_active_schedule boolean;
begin
  if not public.is_safetag_final_admin() then raise exception 'Not authorized'; end if;
  if p_mode not in ('ON','READ_ONLY','OFF') then raise exception 'Invalid service feature mode'; end if;
  if p_schedule_mode is not null and p_schedule_mode not in ('ON','READ_ONLY','OFF') then raise exception 'Invalid scheduled mode'; end if;
  if p_schedule_start_at is not null and p_schedule_end_at is not null and p_schedule_end_at <= p_schedule_start_at then raise exception 'Invalid schedule window'; end if;
  if p_schedule_start_at is not null and p_schedule_start_at <= now() then raise exception 'Schedule start must be in the future'; end if;
  select mode,(schedule_start_at is not null and now() >= schedule_start_at and (schedule_end_at is null or now() < schedule_end_at)) into oldmode,has_active_schedule from public.service_features where feature_key=p_feature_key for update;
  if not found then raise exception 'Unknown service feature'; end if;
  update public.service_features set mode=p_mode,enabled=(p_mode='ON'),maintenance_message=coalesce(nullif(btrim(p_message),''),maintenance_message),expected_recovery_at=p_expected_recovery_at,schedule_id=case when p_schedule_start_at is null then null else gen_random_uuid() end,schedule_previous_mode=case when p_schedule_start_at is null then null else oldmode end,schedule_mode=p_schedule_mode,schedule_start_at=p_schedule_start_at,schedule_end_at=p_schedule_end_at,schedule_message=p_schedule_message,schedule_version=schedule_version+1,updated_at=now(),updated_by=auth.uid() where feature_key=p_feature_key;
  insert into public.service_feature_change_log(feature_key,previous_mode,new_mode,reason,changed_by) values(p_feature_key,oldmode,p_mode,coalesce(nullif(btrim(p_reason),''),case when has_active_schedule then '수동 변경으로 기존 예약 점검 취소' else null end),auth.uid());
  return public.get_service_feature(p_feature_key);
end;
$$;
revoke all on function public.admin_update_service_feature(text,text,text,timestamptz,text,timestamptz,timestamptz,text,text) from public,anon;
grant execute on function public.admin_update_service_feature(text,text,text,timestamptz,text,timestamptz,timestamptz,text,text) to authenticated;

create or replace function public.get_public_item_by_qr_token(p_qr_token uuid)
returns table(id uuid,name text,description text,category text,status text,image_url text)
language plpgsql security definer set search_path = public stable as $$
begin
  if not public.is_service_feature_enabled('qr_scan') or not public.is_service_feature_enabled('public_qr') then raise exception 'SERVICE_FEATURE_DISABLED:public_qr'; end if;
  return query select i.id,i.name,i.description,i.category,i.status,i.image_url from public.items i where i.qr_token=p_qr_token and i.qr_active=true;
end;
$$;
revoke all on function public.get_public_item_by_qr_token(uuid) from public;
grant execute on function public.get_public_item_by_qr_token(uuid) to anon,authenticated;

-- Frontend-compatible RPC names already used by service-features.ts.
drop function if exists public.admin_set_user_service_override(uuid,text,text,text,text);
drop function if exists public.get_user_service_overrides(uuid);
drop function if exists public.admin_delete_user_service_override(uuid,text);
create function public.admin_set_user_service_override(p_user_id uuid,p_feature_key text,p_mode text,p_admin_reason text default null,p_user_message text default null)
returns jsonb language sql security definer set search_path = '' as $$ select public.admin_upsert_service_feature_user_override(p_feature_key,p_user_id,p_mode,p_admin_reason,p_user_message); $$;
create function public.get_user_service_overrides(p_user_id uuid)
returns table(feature_key text,feature_name text,user_id uuid,mode text,admin_reason text,user_message text,updated_at timestamptz)
language sql security definer stable set search_path = '' as $$ select o.feature_key,sf.feature_name,o.user_id,o.mode,o.admin_reason,o.user_message,o.updated_at from public.service_feature_user_overrides o join public.service_features sf on sf.feature_key=o.feature_key where public.is_safetag_admin() and o.user_id=p_user_id order by o.feature_key; $$;
create function public.admin_delete_user_service_override(p_user_id uuid,p_feature_key text)
returns boolean language sql security definer set search_path = '' as $$ select public.admin_delete_service_feature_user_override(p_feature_key,p_user_id); $$;
revoke all on function public.admin_set_user_service_override(uuid,text,text,text,text) from public,anon;
grant execute on function public.admin_set_user_service_override(uuid,text,text,text,text) to authenticated;
revoke all on function public.get_user_service_overrides(uuid) from public,anon;
grant execute on function public.get_user_service_overrides(uuid) to authenticated;
revoke all on function public.admin_delete_user_service_override(uuid,text) from public,anon;
grant execute on function public.admin_delete_user_service_override(uuid,text) to authenticated;
