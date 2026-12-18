-- Block direct contact details in finder/owner chat so return coordination stays in SafeTag.
-- Additive database-layer validation; preserve the existing RPC signatures and security model.
begin;

create or replace function public.send_finder_message(p_qr_token uuid, p_conversation_token uuid, p_message text)
returns table(id uuid, sender_type text, message text, created_at timestamp with time zone)
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_scan_id uuid;
  v_is_blocked boolean;
  v_item_status text;
  v_message text;
  v_recent_messages integer;
begin
  if not public.is_service_feature_write_allowed('messages',null)
     or not public.is_service_feature_write_allowed('qr_scan',null)
     or not public.is_service_feature_write_allowed('public_qr',null) then
    raise exception 'SERVICE_FEATURE_DISABLED:messages';
  end if;
  if p_qr_token is null or p_conversation_token is null then
    raise exception 'INVALID_CONVERSATION';
  end if;
  v_message := btrim(coalesce(p_message,''));
  if char_length(v_message)=0 then raise exception 'EMPTY_MESSAGE'; end if;
  if char_length(v_message)>1000 then raise exception 'MESSAGE_TOO_LONG'; end if;
  if v_message ~* '(^|[^0-9])((\\+?82[- .]?)?0?1[016789][- .]?[0-9]{3,4}[- .]?[0-9]{4}|0[2-6][0-9][- .]?[0-9]{3,4}[- .]?[0-9]{4})([^0-9]|$)'
     or v_message ~* '\\m[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}\\M' then
    raise exception 'MESSAGE_CONTACT_INFO_BLOCKED';
  end if;

  select s.id,s.is_blocked,i.status
    into v_scan_id,v_is_blocked,v_item_status
  from public.scans s
  join public.items i on i.id=s.item_id
  where i.qr_token=p_qr_token
    and i.qr_active=true
    and s.conversation_token=p_conversation_token
  for update of s,i;
  if v_scan_id is null then raise exception 'INVALID_CONVERSATION'; end if;
  if v_item_status='recovered' then raise exception 'ITEM_ALREADY_RECOVERED'; end if;
  if v_is_blocked then raise exception 'CONVERSATION_BLOCKED'; end if;

  select count(*)::integer into v_recent_messages
  from public.messages m
  where m.scan_id=v_scan_id
    and m.created_at >= now() - interval '1 minute';
  if v_recent_messages >= 10 then raise exception 'MESSAGE_RATE_LIMITED'; end if;

  perform set_config('safetag.internal_system','1',true);
  return query
  insert into public.messages(scan_id,sender_id,content)
  values(v_scan_id,null,v_message)
  returning public.messages.id,'finder'::text,public.messages.content,public.messages.created_at;
end;
$function$;

create or replace function public.send_owner_message(p_conversation_id uuid, p_message text)
returns table(id uuid, sender_type text, message text, created_at timestamp with time zone)
language plpgsql
security definer
set search_path to 'public', 'pg_catalog'
as $function$
declare
  v_message text;
  v_user_id uuid := auth.uid();
  v_key bigint;
  v_item_status text;
begin
  if v_user_id is null then
    raise exception 'AUTHENTICATION_REQUIRED';
  end if;
  if p_conversation_id is null then
    raise exception 'INVALID_CONVERSATION';
  end if;
  if not public.is_service_feature_write_allowed('messages', v_user_id) then
    raise exception 'SERVICE_FEATURE_DISABLED:messages';
  end if;
  v_message := btrim(coalesce(p_message, ''));
  if char_length(v_message) = 0 then
    raise exception 'EMPTY_MESSAGE';
  end if;
  if char_length(v_message) > 1000 then
    raise exception 'MESSAGE_TOO_LONG';
  end if;
  if v_message ~* '(^|[^0-9])((\\+?82[- .]?)?0?1[016789][- .]?[0-9]{3,4}[- .]?[0-9]{4}|0[2-6][0-9][- .]?[0-9]{3,4}[- .]?[0-9]{4})([^0-9]|$)'
     or v_message ~* '\\m[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}\\M' then
    raise exception 'MESSAGE_CONTACT_INFO_BLOCKED';
  end if;
  select i.status into v_item_status
  from public.scans s
  join public.items i on i.id = s.item_id
  where s.id = p_conversation_id and i.user_id = v_user_id
  for update of s,i;
  if not found then
    raise exception 'UNAUTHORIZED_CONVERSATION';
  end if;
  if v_item_status = 'recovered' then
    raise exception 'ITEM_ALREADY_RECOVERED';
  end if;
  v_key := hashtextextended(v_user_id::text || ':' || p_conversation_id::text, 0);
  perform pg_advisory_xact_lock(v_key);
  if (
    select count(*) from public.messages m
    where m.scan_id = p_conversation_id
      and m.sender_id = v_user_id
      and m.created_at >= now() - interval '1 minute'
  ) >= 10 then
    raise exception 'MESSAGE_RATE_LIMITED';
  end if;
  return query
  insert into public.messages (scan_id, sender_id, content)
  values (p_conversation_id, v_user_id, v_message)
  returning public.messages.id, 'owner'::text, public.messages.content, public.messages.created_at;
end;
$function$;

commit;
