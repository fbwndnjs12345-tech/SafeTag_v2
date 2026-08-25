-- SafeTag security surface hardening
-- Cross-checks Service Feature controls against RLS, triggers, SECURITY DEFINER RPCs and Storage.

-- Transfer writes must actually be connected to the existing Service Feature gate.
drop trigger if exists trg_service_feature_item_transfer_requests on public.item_transfer_requests;
create trigger trg_service_feature_item_transfer_requests
before insert or update or delete on public.item_transfer_requests
for each row execute function public.guard_service_feature_writes();

-- Protect account-state columns while keeping existing profile/language client writes working.
create or replace function public.guard_user_profile_writes()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if public.is_safetag_admin() then return new; end if;
  if new.email is distinct from old.email or new.is_active is distinct from old.is_active or new.item_limit is distinct from old.item_limit then raise exception 'USER_FIELD_NOT_EDITABLE'; end if;
  if (new.onboarding_completed is distinct from old.onboarding_completed or new.terms_agreed_at is distinct from old.terms_agreed_at or new.privacy_agreed_at is distinct from old.privacy_agreed_at or new.terms_version is distinct from old.terms_version or new.privacy_version is distinct from old.privacy_version) and coalesce(current_setting('safetag.internal_signup', true), '') <> '1' then raise exception 'CONSENT_FIELDS_NOT_EDITABLE'; end if;
  if (new.full_name is distinct from old.full_name or new.avatar_url is distinct from old.avatar_url) and not public.is_service_feature_write_allowed('profile_update', auth.uid()) then raise exception 'SERVICE_FEATURE_DISABLED:profile_update'; end if;
  if new.language is distinct from old.language and not public.is_service_feature_write_allowed('user_settings', auth.uid()) then raise exception 'SERVICE_FEATURE_DISABLED:user_settings'; end if;
  return new;
end;
$$;
drop trigger if exists trg_guard_user_profile_writes on public.users;
create trigger trg_guard_user_profile_writes before update on public.users for each row execute function public.guard_user_profile_writes();
revoke all on function public.guard_user_profile_writes() from public, anon, authenticated;

-- Signup consent uses the controlled internal path instead of a freely editable UPDATE.
create or replace function public.complete_signup(p_terms_version text,p_privacy_version text)
returns void language plpgsql security definer set search_path = '' as $$
declare current_user_id uuid := auth.uid();
begin
  if current_user_id is null then raise exception 'Authentication required'; end if;
  if nullif(trim(p_terms_version), '') is null or nullif(trim(p_privacy_version), '') is null then raise exception 'Terms and privacy versions are required'; end if;
  perform set_config('safetag.internal_signup', '1', true);
  update public.users set onboarding_completed=true,terms_agreed_at=now(),privacy_agreed_at=now(),terms_version=trim(p_terms_version),privacy_version=trim(p_privacy_version),updated_at=now() where id=current_user_id;
  if not found then raise exception 'User profile does not exist'; end if;
end;
$$;
revoke all on function public.complete_signup(text,text) from public, anon;
grant execute on function public.complete_signup(text,text) to authenticated;

-- A normal user may only resolve their own user override. Admins may inspect another user.
create or replace function public.get_effective_service_feature(p_feature_key text,p_user_id uuid default auth.uid())
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare sf public.service_features; ov text; eff text; msg text; rec timestamptz; target_user uuid := coalesce(p_user_id,auth.uid());
begin
  if target_user is distinct from auth.uid() and not public.is_safetag_admin() then raise exception 'Not authorized'; end if;
  select * into sf from public.service_features where feature_key=p_feature_key;
  if not found then return jsonb_build_object('feature_key',p_feature_key,'mode','ON','enabled',true); end if;
  if sf.schedule_start_at is not null and now() >= sf.schedule_start_at and (sf.schedule_end_at is null or now() < sf.schedule_end_at) then eff:=coalesce(sf.schedule_mode,sf.mode); msg:=coalesce(sf.schedule_message,sf.maintenance_message); rec:=sf.schedule_end_at;
  elsif sf.schedule_end_at is not null and now() >= sf.schedule_end_at then eff:=coalesce(sf.schedule_previous_mode,'ON'); msg:=sf.maintenance_message; rec:=null;
  else eff:=sf.mode; msg:=sf.maintenance_message; rec:=sf.expected_recovery_at; end if;
  if target_user is not null then select u.mode into ov from public.service_feature_user_overrides u where u.feature_key=p_feature_key and u.user_id=target_user; end if;
  if eff='OFF' then null; elsif ov='OFF' then eff:='OFF'; elsif ov='READ_ONLY' then eff:='READ_ONLY'; end if;
  return jsonb_build_object('feature_key',sf.feature_key,'feature_name',sf.feature_name,'mode',eff,'enabled',eff<>'OFF','maintenance_message',coalesce(msg,'현재 이 기능을 점검하고 있습니다. 잠시 후 다시 이용해주세요.'),'expected_recovery_at',rec,'updated_at',sf.updated_at);
end;
$$;
revoke all on function public.get_effective_service_feature(text,uuid) from public;
grant execute on function public.get_effective_service_feature(text,uuid) to anon, authenticated;

-- Notification rows are server-owned except for the user's read flag.
create or replace function public.guard_notification_updates()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if public.is_safetag_admin() or coalesce(current_setting('safetag.internal_system', true), '')='1' then return new; end if;
  if new.id is distinct from old.id or new.user_id is distinct from old.user_id or new.item_id is distinct from old.item_id or new.type is distinct from old.type or new.title is distinct from old.title or new.body is distinct from old.body or new.created_at is distinct from old.created_at or new.scan_id is distinct from old.scan_id or new.message_id is distinct from old.message_id then raise exception 'NOTIFICATION_FIELDS_NOT_EDITABLE'; end if;
  new.updated_at:=now(); return new;
end;
$$;
drop trigger if exists trg_guard_notification_updates on public.notifications;
create trigger trg_guard_notification_updates before update on public.notifications for each row execute function public.guard_notification_updates();
revoke all on function public.guard_notification_updates() from public, anon, authenticated;

-- Public Finder operations obey QR/public/message controls and basic throttling.
create or replace function public.start_finder_conversation(p_qr_token uuid)
returns table(conversation_token uuid) language plpgsql security definer set search_path = '' as $$
declare v_item_id uuid; v_conversation_token uuid;
begin
  if not public.is_service_feature_write_allowed('qr_scan',null) or not public.is_service_feature_write_allowed('public_qr',null) then raise exception 'SERVICE_FEATURE_DISABLED:qr_scan'; end if;
  if p_qr_token is null then raise exception 'INVALID_QR_TOKEN'; end if;
  select i.id into v_item_id from public.items i where i.qr_token=p_qr_token and i.qr_active=true;
  if v_item_id is null then raise exception 'INVALID_OR_INACTIVE_QR'; end if;
  v_conversation_token:=gen_random_uuid();
  insert into public.scans(item_id,scanned_by,conversation_token) values(v_item_id,null,v_conversation_token);
  return query select v_conversation_token;
end;
$$;

create or replace function public.start_finder_conversation(p_qr_token uuid,p_latitude double precision,p_longitude double precision,p_accuracy double precision)
returns table(conversation_token uuid) language plpgsql security definer set search_path = '' as $$
declare v_item_id uuid; v_conversation_token uuid; v_latitude double precision; v_longitude double precision;
begin
  if not public.is_service_feature_write_allowed('qr_scan',null) or not public.is_service_feature_write_allowed('public_qr',null) then raise exception 'SERVICE_FEATURE_DISABLED:qr_scan'; end if;
  if p_qr_token is null then raise exception 'INVALID_QR_TOKEN'; end if;
  select i.id into v_item_id from public.items i where i.qr_token=p_qr_token and i.qr_active=true;
  if v_item_id is null then raise exception 'INVALID_OR_INACTIVE_QR'; end if;
  if p_latitude between -90 and 90 and p_longitude between -180 and 180 then v_latitude:=p_latitude; v_longitude:=p_longitude; else v_latitude:=null; v_longitude:=null; end if;
  v_conversation_token:=gen_random_uuid();
  insert into public.scans(item_id,scanned_by,conversation_token,latitude,longitude,accuracy) values(v_item_id,null,v_conversation_token,v_latitude,v_longitude,case when v_latitude is not null then greatest(coalesce(p_accuracy,0),0) else null end);
  return query select v_conversation_token;
end;
$$;

create or replace function public.send_finder_message(p_qr_token uuid,p_conversation_token uuid,p_message text)
returns table(id uuid,sender_type text,message text,created_at timestamptz) language plpgsql security definer set search_path = '' as $$
declare v_scan_id uuid; v_message text;
begin
  if not public.is_service_feature_write_allowed('messages',null) or not public.is_service_feature_write_allowed('qr_scan',null) or not public.is_service_feature_write_allowed('public_qr',null) then raise exception 'SERVICE_FEATURE_DISABLED:messages'; end if;
  if p_qr_token is null or p_conversation_token is null then raise exception 'INVALID_CONVERSATION'; end if;
  v_message:=btrim(coalesce(p_message,''));
  if char_length(v_message)=0 then raise exception 'EMPTY_MESSAGE'; end if;
  if char_length(v_message)>1000 then raise exception 'MESSAGE_TOO_LONG'; end if;
  select s.id into v_scan_id from public.scans s join public.items i on i.id=s.item_id where i.qr_token=p_qr_token and i.qr_active=true and s.conversation_token=p_conversation_token;
  if v_scan_id is null then raise exception 'INVALID_CONVERSATION'; end if;
  if (select count(*) from public.messages m where m.scan_id=v_scan_id and m.created_at>=now()-interval '1 minute')>=10 then raise exception 'MESSAGE_RATE_LIMITED'; end if;
  perform set_config('safetag.internal_system','1',true);
  return query insert into public.messages(scan_id,sender_id,content) values(v_scan_id,null,v_message) returning public.messages.id,'finder'::text,public.messages.content,public.messages.created_at;
end;
$$;

create or replace function public.get_public_messages_by_conversation(p_qr_token uuid,p_conversation_token uuid)
returns table(id uuid,sender_type text,message text,created_at timestamptz) language sql stable security definer set search_path = '' as $$
  select m.id,case when m.sender_id is null then 'finder' else 'owner' end::text,m.content,m.created_at from public.messages m join public.scans s on s.id=m.scan_id join public.items i on i.id=s.item_id where public.is_service_feature_enabled('qr_scan') and public.is_service_feature_enabled('public_qr') and i.qr_token=p_qr_token and i.qr_active=true and s.conversation_token=p_conversation_token order by m.created_at asc,m.id asc;
$$;

create or replace function public.update_finder_scan_location(p_qr_token uuid,p_conversation_token uuid,p_latitude double precision,p_longitude double precision,p_accuracy double precision)
returns void language plpgsql security definer set search_path = '' as $$
declare v_scan_id uuid;
begin
  if not public.is_service_feature_write_allowed('qr_scan',null) or not public.is_service_feature_write_allowed('public_qr',null) then raise exception 'SERVICE_FEATURE_DISABLED:qr_scan'; end if;
  if p_qr_token is null or p_conversation_token is null then raise exception 'INVALID_CONVERSATION'; end if;
  if p_latitude is null or p_longitude is null or p_latitude not between -90 and 90 or p_longitude not between -180 and 180 then raise exception 'INVALID_LOCATION'; end if;
  select s.id into v_scan_id from public.scans s join public.items i on i.id=s.item_id where i.qr_token=p_qr_token and i.qr_active=true and s.conversation_token=p_conversation_token;
  if v_scan_id is null then raise exception 'INVALID_CONVERSATION'; end if;
  if exists(select 1 from public.scans s where s.id=v_scan_id and s.updated_at>=now()-interval '5 seconds') then raise exception 'LOCATION_RATE_LIMITED'; end if;
  perform set_config('safetag.internal_system','1',true);
  update public.scans set latitude=p_latitude,longitude=p_longitude,accuracy=greatest(coalesce(p_accuracy,0),0),updated_at=now() where id=v_scan_id;
  update public.notifications set body='QR 코드가 스캔되었습니다. 스캔 위치를 확인할 수 있습니다.',updated_at=now() where scan_id=v_scan_id and type='scan';
end;
$$;

create or replace function public.mark_finder_scan_location_unavailable(p_qr_token uuid,p_conversation_token uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v_scan_id uuid;
begin
  if not public.is_service_feature_write_allowed('qr_scan',null) or not public.is_service_feature_write_allowed('public_qr',null) then raise exception 'SERVICE_FEATURE_DISABLED:qr_scan'; end if;
  if p_qr_token is null or p_conversation_token is null then raise exception 'INVALID_CONVERSATION'; end if;
  select s.id into v_scan_id from public.scans s join public.items i on i.id=s.item_id where i.qr_token=p_qr_token and i.qr_active=true and s.conversation_token=p_conversation_token;
  if v_scan_id is null then raise exception 'INVALID_CONVERSATION'; end if;
  perform set_config('safetag.internal_system','1',true);
  update public.notifications set body='QR 코드가 스캔되었습니다. 스캔 위치 정보는 제공되지 않았습니다.',updated_at=now() where scan_id=v_scan_id and type='scan';
end;
$$;

-- Explicit function grants: anonymous only for the intentionally public Finder API.
revoke all on function public.start_finder_conversation(uuid) from public;
revoke all on function public.start_finder_conversation(uuid,double precision,double precision,double precision) from public;
revoke all on function public.send_finder_message(uuid,uuid,text) from public;
revoke all on function public.get_public_messages_by_conversation(uuid,uuid) from public;
revoke all on function public.update_finder_scan_location(uuid,uuid,double precision,double precision,double precision) from public;
revoke all on function public.mark_finder_scan_location_unavailable(uuid,uuid) from public;
grant execute on function public.start_finder_conversation(uuid) to anon,authenticated;
grant execute on function public.start_finder_conversation(uuid,double precision,double precision,double precision) to anon,authenticated;
grant execute on function public.send_finder_message(uuid,uuid,text) to anon,authenticated;
grant execute on function public.get_public_messages_by_conversation(uuid,uuid) to anon,authenticated;
grant execute on function public.update_finder_scan_location(uuid,uuid,double precision,double precision,double precision) to anon,authenticated;
grant execute on function public.mark_finder_scan_location_unavailable(uuid,uuid) to anon,authenticated;

revoke all on function public.auto_reset_recovered_items() from public,anon,authenticated;
grant execute on function public.auto_reset_recovered_items() to service_role;
revoke all on function public.ensure_current_user_profile() from public,anon;
grant execute on function public.ensure_current_user_profile() to authenticated;
revoke all on function public.get_owner_message_conversations() from public,anon;
grant execute on function public.get_owner_message_conversations() to authenticated;
revoke all on function public.get_owner_messages(uuid) from public,anon;
grant execute on function public.get_owner_messages(uuid) to authenticated;
revoke all on function public.request_item_share(uuid,text) from public,anon;
grant execute on function public.request_item_share(uuid,text) to authenticated;
revoke all on function public.respond_item_share(uuid,boolean) from public,anon;
grant execute on function public.respond_item_share(uuid,boolean) to authenticated;
revoke all on function public.cancel_item_share(uuid) from public,anon;
grant execute on function public.cancel_item_share(uuid) to authenticated;
revoke all on function public.remove_item_member(uuid,uuid) from public,anon;
grant execute on function public.remove_item_member(uuid,uuid) to authenticated;
revoke all on function public.get_my_item_share_requests() from public,anon;
grant execute on function public.get_my_item_share_requests() to authenticated;

-- Storage: remove duplicate public write policies and bind writes to Service Features.
drop policy if exists "Item images are publicly readable" on storage.objects;
drop policy if exists "Public can view item images" on storage.objects;
create policy "Public can view item images" on storage.objects for select to public using (bucket_id='item-images');
drop policy if exists "Users can upload their own images" on storage.objects;
drop policy if exists "Users can upload their own item images" on storage.objects;
create policy "Users can upload their own item images" on storage.objects for insert to authenticated with check (bucket_id='item-images' and (storage.foldername(name))[1]=(select auth.uid())::text and public.is_service_feature_write_allowed('item_create',(select auth.uid())));
drop policy if exists "Users can update their own images" on storage.objects;
drop policy if exists "Users can update their own item images" on storage.objects;
create policy "Users can update their own item images" on storage.objects for update to authenticated using (bucket_id='item-images' and (storage.foldername(name))[1]=(select auth.uid())::text and public.is_service_feature_write_allowed('item_update',(select auth.uid()))) with check (bucket_id='item-images' and (storage.foldername(name))[1]=(select auth.uid())::text and public.is_service_feature_write_allowed('item_update',(select auth.uid())));
drop policy if exists "Users can delete their own images" on storage.objects;
drop policy if exists "Users can delete their own item images" on storage.objects;
create policy "Users can delete their own item images" on storage.objects for delete to authenticated using (bucket_id='item-images' and (storage.foldername(name))[1]=(select auth.uid())::text and public.is_service_feature_write_allowed('item_delete',(select auth.uid())));

drop policy if exists "Users can upload their own avatars" on storage.objects;
create policy "Users can upload their own avatars" on storage.objects for insert to authenticated with check (bucket_id='avatars' and (storage.foldername(name))[1]=(select auth.uid())::text and public.is_service_feature_write_allowed('profile_update',(select auth.uid())));
drop policy if exists "Users can update their own avatars" on storage.objects;
create policy "Users can update their own avatars" on storage.objects for update to authenticated using (bucket_id='avatars' and (storage.foldername(name))[1]=(select auth.uid())::text and public.is_service_feature_write_allowed('profile_update',(select auth.uid()))) with check (bucket_id='avatars' and (storage.foldername(name))[1]=(select auth.uid())::text and public.is_service_feature_write_allowed('profile_update',(select auth.uid())));
drop policy if exists "Users can delete their own avatars" on storage.objects;
create policy "Users can delete their own avatars" on storage.objects for delete to authenticated using (bucket_id='avatars' and (storage.foldername(name))[1]=(select auth.uid())::text and public.is_service_feature_write_allowed('profile_update',(select auth.uid())));

drop index if exists public.items_qr_token_idx;
