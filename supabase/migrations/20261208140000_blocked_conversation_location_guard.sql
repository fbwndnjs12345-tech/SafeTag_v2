-- A blocked finder conversation must not continue sending location updates either.
begin;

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
set search_path = ''
as $function$
declare
  v_scan_id uuid;
  v_is_blocked boolean;
begin
  if not public.is_service_feature_write_allowed('qr_scan',null)
     or not public.is_service_feature_write_allowed('public_qr',null) then
    raise exception 'SERVICE_FEATURE_DISABLED:qr_scan';
  end if;
  if p_qr_token is null or p_conversation_token is null then
    raise exception 'INVALID_CONVERSATION';
  end if;
  if p_latitude is null or p_longitude is null
     or p_latitude not between -90 and 90
     or p_longitude not between -180 and 180 then
    raise exception 'INVALID_LOCATION';
  end if;

  select s.id,s.is_blocked into v_scan_id,v_is_blocked
  from public.scans s
  join public.items i on i.id=s.item_id
  where i.qr_token=p_qr_token
    and i.qr_active=true
    and s.conversation_token=p_conversation_token
  for update of s;

  if v_scan_id is null then raise exception 'INVALID_CONVERSATION'; end if;
  if v_is_blocked then raise exception 'CONVERSATION_BLOCKED'; end if;

  if exists (
    select 1 from public.scans s
    where s.id=v_scan_id
      and s.latitude is not null
      and s.longitude is not null
      and s.updated_at>=now()-interval '10 seconds'
      and (s.latitude is distinct from p_latitude or s.longitude is distinct from p_longitude)
  ) then
    raise exception 'LOCATION_RATE_LIMITED';
  end if;

  perform set_config('safetag.internal_system','1',true);
  update public.scans
     set latitude=p_latitude,
         longitude=p_longitude,
         accuracy=greatest(coalesce(p_accuracy,0),0),
         updated_at=now()
   where id=v_scan_id;

  update public.notifications
     set body='QR 코드가 스캔되었습니다. 스캔 위치를 확인할 수 있습니다.',
         updated_at=now()
   where scan_id=v_scan_id and type='scan';
end;
$function$;

create or replace function public.mark_finder_scan_location_unavailable(
  p_qr_token uuid,
  p_conversation_token uuid
)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_scan_id uuid;
  v_is_blocked boolean;
begin
  if not public.is_service_feature_write_allowed('qr_scan',null)
     or not public.is_service_feature_write_allowed('public_qr',null) then
    raise exception 'SERVICE_FEATURE_DISABLED:qr_scan';
  end if;
  if p_qr_token is null or p_conversation_token is null then
    raise exception 'INVALID_CONVERSATION';
  end if;

  select s.id,s.is_blocked into v_scan_id,v_is_blocked
  from public.scans s
  join public.items i on i.id=s.item_id
  where i.qr_token=p_qr_token
    and i.qr_active=true
    and s.conversation_token=p_conversation_token
  for update of s;

  if v_scan_id is null then raise exception 'INVALID_CONVERSATION'; end if;
  if v_is_blocked then raise exception 'CONVERSATION_BLOCKED'; end if;

  perform set_config('safetag.internal_system','1',true);
  update public.notifications
     set body='QR 코드가 스캔되었습니다. 스캔 위치 정보는 제공되지 않았습니다.',
         updated_at=now()
   where scan_id=v_scan_id and type='scan';
end;
$function$;

revoke all on function public.update_finder_scan_location(uuid,uuid,double precision,double precision,double precision) from public;
grant execute on function public.update_finder_scan_location(uuid,uuid,double precision,double precision,double precision) to anon,authenticated;
revoke all on function public.mark_finder_scan_location_unavailable(uuid,uuid) from public;
grant execute on function public.mark_finder_scan_location_unavailable(uuid,uuid) to anon,authenticated;

commit;
