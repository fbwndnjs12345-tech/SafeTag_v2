-- SafeTag QR scan location support
-- ---------------------------------------------------------------------------
-- Adds optional consent-based geolocation to the existing scans flow.
-- Location is stored only when the finder explicitly grants browser location
-- access. QR scanning and messaging continue to work without it.
-- Apply after schema.sql / messaging.sql / qr-scan-notification-fix.sql.
-- ---------------------------------------------------------------------------

alter table public.scans
  add column if not exists latitude double precision,
  add column if not exists longitude double precision,
  add column if not exists accuracy double precision;

create or replace function public.start_finder_conversation(
  p_qr_token uuid,
  p_latitude double precision,
  p_longitude double precision,
  p_accuracy double precision
)
returns table (conversation_token uuid)
language plpgsql
security definer
set search_path = public, pg_temp
as $fn$
declare
  v_item_id uuid;
  v_conversation_token uuid;
  v_latitude double precision;
  v_longitude double precision;
begin
  if p_qr_token is null then raise exception 'INVALID_QR_TOKEN'; end if;

  select i.id into v_item_id
  from public.items i
  where i.qr_token = p_qr_token and i.qr_active = true;

  if v_item_id is null then raise exception 'INVALID_OR_INACTIVE_QR'; end if;

  if p_latitude between -90 and 90 and p_longitude between -180 and 180 then
    v_latitude := p_latitude;
    v_longitude := p_longitude;
  else
    v_latitude := null;
    v_longitude := null;
  end if;

  v_conversation_token := gen_random_uuid();

  insert into public.scans (item_id, scanned_by, conversation_token, latitude, longitude, accuracy)
  values (
    v_item_id,
    null,
    v_conversation_token,
    v_latitude,
    v_longitude,
    case when v_latitude is not null then greatest(p_accuracy, 0) else null end
  );

  return query select v_conversation_token;
end;
$fn$;

create or replace function public.update_finder_scan_location(
  p_qr_token uuid,
  p_conversation_token uuid,
  p_latitude double precision,
  p_longitude double precision,
  p_accuracy double precision
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $fn$
declare
  v_scan_id uuid;
begin
  if p_qr_token is null or p_conversation_token is null then raise exception 'INVALID_CONVERSATION'; end if;
  if p_latitude is null or p_longitude is null or p_latitude not between -90 and 90 or p_longitude not between -180 and 180 then raise exception 'INVALID_LOCATION'; end if;

  select s.id into v_scan_id
  from public.scans s
  join public.items i on i.id = s.item_id
  where i.qr_token = p_qr_token and i.qr_active = true and s.conversation_token = p_conversation_token;

  if v_scan_id is null then raise exception 'INVALID_CONVERSATION'; end if;

  update public.scans
  set latitude = p_latitude, longitude = p_longitude, accuracy = greatest(p_accuracy, 0), updated_at = now()
  where id = v_scan_id;

  update public.notifications
  set body = 'QR 코드가 스캔되었습니다. 스캔 위치를 확인할 수 있습니다.', updated_at = now()
  where scan_id = v_scan_id and type = 'scan';
end;
$fn$;

create or replace function public.mark_finder_scan_location_unavailable(
  p_qr_token uuid,
  p_conversation_token uuid
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $fn$
declare
  v_scan_id uuid;
begin
  if p_qr_token is null or p_conversation_token is null then raise exception 'INVALID_CONVERSATION'; end if;

  select s.id into v_scan_id
  from public.scans s
  join public.items i on i.id = s.item_id
  where i.qr_token = p_qr_token and i.qr_active = true and s.conversation_token = p_conversation_token;

  if v_scan_id is null then raise exception 'INVALID_CONVERSATION'; end if;

  update public.notifications
  set body = 'QR 코드가 스캔되었습니다. 스캔 위치 정보는 제공되지 않았습니다.', updated_at = now()
  where scan_id = v_scan_id and type = 'scan';
end;
$fn$;

revoke all on function public.start_finder_conversation(uuid, double precision, double precision, double precision) from public;
revoke all on function public.update_finder_scan_location(uuid, uuid, double precision, double precision, double precision) from public;
revoke all on function public.mark_finder_scan_location_unavailable(uuid, uuid) from public;

grant execute on function public.start_finder_conversation(uuid, double precision, double precision, double precision) to anon, authenticated;
grant execute on function public.update_finder_scan_location(uuid, uuid, double precision, double precision, double precision) to anon, authenticated;
grant execute on function public.mark_finder_scan_location_unavailable(uuid, uuid) to anon, authenticated;
