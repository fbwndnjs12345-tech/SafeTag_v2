-- Production security hardening applied to Supabase on 2026-09-26.
begin;

-- SECURITY DEFINER functions that are intentionally API-callable by anonymous
-- QR/finder traffic remain exposed. All other public SECURITY DEFINER functions
-- have already had anonymous EXECUTE removed in prior migrations.
-- Keep message/scan helper search paths free of pg_temp.
alter function public.send_owner_message(uuid,text) set search_path = public, pg_catalog;
alter function public.notify_item_owner_of_scan() set search_path = public, pg_catalog;
alter function public.notify_item_owner_of_finder_message() set search_path = public, pg_catalog;
alter function public.delete_owned_scan(uuid) set search_path = public, pg_catalog;
alter function public.update_owned_scan_location(uuid,double precision,double precision,double precision,text) set search_path = public, pg_catalog;
alter function public.update_owned_scan_details(uuid,text,timestamp with time zone) set search_path = public, pg_catalog;
alter function public.mark_owner_message_read(uuid) set search_path = public, pg_catalog;
alter function public.mark_owner_conversation_read(uuid) set search_path = public, pg_catalog;
alter function public.mark_all_owner_messages_read() set search_path = public, pg_catalog;
alter function public.get_owner_message_conversations() set search_path = public, pg_catalog;
alter function public.get_owner_messages(uuid) set search_path = public, pg_catalog;

-- Bound unauthenticated QR scan creation to reduce abuse/scan-row flooding.
-- The advisory transaction lock makes the per-item counter concurrency-safe:
-- concurrent requests cannot all pass the count check before inserting.
create or replace function public.start_finder_conversation(p_qr_token uuid)
returns table(conversation_token uuid)
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_item_id uuid;
  v_conversation_token uuid;
  v_recent_scans integer;
  v_key bigint;
begin
  if not public.is_service_feature_write_allowed('qr_scan',null)
     or not public.is_service_feature_write_allowed('public_qr',null) then
    raise exception 'SERVICE_FEATURE_DISABLED:qr_scan';
  end if;
  if p_qr_token is null then raise exception 'INVALID_QR_TOKEN'; end if;
  select i.id into v_item_id
  from public.items i
  where i.qr_token=p_qr_token and i.qr_active=true;
  if v_item_id is null then raise exception 'INVALID_OR_INACTIVE_QR'; end if;

  v_key:=hashtextextended(v_item_id::text,0);
  perform pg_advisory_xact_lock(v_key);

  select count(*)::integer into v_recent_scans
  from public.scans s
  where s.item_id=v_item_id and s.created_at >= now() - interval '1 minute';
  if v_recent_scans >= 60 then raise exception 'QR_SCAN_RATE_LIMITED'; end if;
  v_conversation_token:=gen_random_uuid();
  insert into public.scans(item_id,scanned_by,conversation_token)
  values(v_item_id,null,v_conversation_token);
  return query select v_conversation_token;
end;
$function$;

create or replace function public.start_finder_conversation(
  p_qr_token uuid,
  p_latitude double precision,
  p_longitude double precision,
  p_accuracy double precision
)
returns table(conversation_token uuid)
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_item_id uuid;
  v_conversation_token uuid;
  v_latitude double precision;
  v_longitude double precision;
  v_recent_scans integer;
  v_key bigint;
begin
  if not public.is_service_feature_write_allowed('qr_scan',null)
     or not public.is_service_feature_write_allowed('public_qr',null) then
    raise exception 'SERVICE_FEATURE_DISABLED:qr_scan';
  end if;
  if p_qr_token is null then raise exception 'INVALID_QR_TOKEN'; end if;
  select i.id into v_item_id
  from public.items i
  where i.qr_token=p_qr_token and i.qr_active=true;
  if v_item_id is null then raise exception 'INVALID_OR_INACTIVE_QR'; end if;

  v_key:=hashtextextended(v_item_id::text,0);
  perform pg_advisory_xact_lock(v_key);

  select count(*)::integer into v_recent_scans
  from public.scans s
  where s.item_id=v_item_id and s.created_at >= now() - interval '1 minute';
  if v_recent_scans >= 60 then raise exception 'QR_SCAN_RATE_LIMITED'; end if;
  if p_latitude between -90 and 90 and p_longitude between -180 and 180 then
    v_latitude:=p_latitude; v_longitude:=p_longitude;
  else
    v_latitude:=null; v_longitude:=null;
  end if;
  v_conversation_token:=gen_random_uuid();
  insert into public.scans(item_id,scanned_by,conversation_token,latitude,longitude,accuracy)
  values(v_item_id,null,v_conversation_token,v_latitude,v_longitude,
    case when v_latitude is not null then greatest(coalesce(p_accuracy,0),0) else null end);
  return query select v_conversation_token;
end;
$function$;

-- Prevent unbounded conversation-history responses.
create or replace function public.get_public_messages_by_conversation(
  p_qr_token uuid,
  p_conversation_token uuid
)
returns table(id uuid, sender_type text, message text, created_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $function$
  select m.id,
    case when m.sender_id is null then 'finder' else 'owner' end::text,
    m.content,m.created_at
  from public.messages m
  join public.scans s on s.id=m.scan_id
  join public.items i on i.id=s.item_id
  where public.is_service_feature_enabled('qr_scan')
    and public.is_service_feature_enabled('public_qr')
    and i.qr_token=p_qr_token
    and i.qr_active=true
    and s.conversation_token=p_conversation_token
  order by m.created_at asc,m.id asc
  limit 200;
$function$;

commit;
