-- Email/password identities are already re-authenticated by Supabase Auth.
-- Only social identities require the separate SafeTag password verification.
create or replace function public.safetag_password_verified()
returns boolean
language sql
stable
set search_path = public
as $function$
  select auth.uid() is not null
    and (
      (
        coalesce(auth.jwt() -> 'app_metadata' ->> 'provider', '') = 'email'
        and not coalesce(
          (auth.jwt() -> 'app_metadata' -> 'providers')
            ?| array['google', 'kakao', 'custom:naver', 'naver'],
          false
        )
      )
      or (
        coalesce(
          (auth.jwt() -> 'app_metadata' ->> 'safetag_password_configured') = 'true',
          false
        )
        and (auth.jwt() -> 'app_metadata' ->> 'safetag_password_verified_session_id')
          = (auth.jwt() ->> 'session_id')
        and coalesce(
          (auth.jwt() -> 'app_metadata' ->> 'safetag_password_verified_until')::bigint
            > extract(epoch from now())::bigint,
          false
        )
      )
    );
$function$;

-- Keep owner messaging subject to the same server-side feature control and
-- per-conversation rate limit as finder messaging.
create or replace function public.send_owner_message(
  p_conversation_id uuid,
  p_message text
)
returns table(id uuid, sender_type text, message text, created_at timestamptz)
language plpgsql
security definer
set search_path = public, pg_catalog
as $function$
declare
  v_message text;
  v_user_id uuid := auth.uid();
  v_key bigint;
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

  if not exists (
    select 1
    from public.scans s
    join public.items i on i.id = s.item_id
    where s.id = p_conversation_id
      and i.user_id = v_user_id
  ) then
    raise exception 'UNAUTHORIZED_CONVERSATION';
  end if;

  v_key := hashtextextended(v_user_id::text || ':' || p_conversation_id::text, 0);
  perform pg_advisory_xact_lock(v_key);

  if (
    select count(*)
    from public.messages m
    where m.scan_id = p_conversation_id
      and m.sender_id = v_user_id
      and m.created_at >= now() - interval '1 minute'
  ) >= 10 then
    raise exception 'MESSAGE_RATE_LIMITED';
  end if;

  return query
  insert into public.messages (scan_id, sender_id, content)
  values (p_conversation_id, v_user_id, v_message)
  returning
    public.messages.id,
    'owner'::text,
    public.messages.content,
    public.messages.created_at;
end;
$function$;
