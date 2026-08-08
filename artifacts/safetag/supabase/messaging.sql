-- SafeTag messaging feature
-- ---------------------------------------------------------------------------
-- Additive only. This migration uses the existing `scans` and `messages`
-- tables from schema.sql. It does not alter tables, columns, auth, storage,
-- existing RLS policies, or the public QR lookup RPC.
--
-- Run once in the Supabase SQL Editor. Every statement is safe to re-run.
-- The RPCs intentionally return only message data and never owner identity.
-- ---------------------------------------------------------------------------

-- A message thread is represented by a scan row for the item. Finder
-- messages have a null sender_id; owner replies use the authenticated user's
-- id. This helper is not exposed to client roles.
create or replace function public.ensure_message_scan(p_item_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_scan_id uuid;
begin
  select s.id
    into v_scan_id
    from public.scans s
   where s.item_id = p_item_id
     and s.scanned_by is null
   order by s.created_at asc
   limit 1;

  if v_scan_id is null then
    insert into public.scans (item_id, scanned_by)
    values (p_item_id, null)
    returning id into v_scan_id;
  end if;

  return v_scan_id;
end;
$fn$;

revoke all on function public.ensure_message_scan(uuid) from public;

-- Finder: send a message without authentication for a valid active QR token.
create or replace function public.send_finder_message(
  p_qr_token uuid,
  p_message text
)
returns table (
  id uuid,
  sender_type text,
  message text,
  created_at timestamptz
)
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_item_id uuid;
  v_scan_id uuid;
  v_message text;
begin
  if p_qr_token is null then
    raise exception 'INVALID_QR_TOKEN';
  end if;

  v_message := btrim(coalesce(p_message, ''));

  if char_length(v_message) = 0 then
    raise exception 'EMPTY_MESSAGE';
  end if;

  if char_length(v_message) > 1000 then
    raise exception 'MESSAGE_TOO_LONG';
  end if;

  select i.id
    into v_item_id
    from public.items i
   where i.qr_token = p_qr_token
     and i.qr_active = true;

  if v_item_id is null then
    raise exception 'INVALID_OR_INACTIVE_QR';
  end if;

  v_scan_id := public.ensure_message_scan(v_item_id);

  return query
  insert into public.messages (scan_id, sender_id, content)
  values (v_scan_id, null, v_message)
  returning
    public.messages.id,
    'finder'::text,
    public.messages.content,
    public.messages.created_at;
end;
$fn$;

-- Finder: read only the conversation for a valid active QR token.
create or replace function public.get_public_messages_by_qr_token(
  p_qr_token uuid
)
returns table (
  id uuid,
  sender_type text,
  message text,
  created_at timestamptz
)
language sql
security definer
set search_path = public
stable
as $fn$
  select
    m.id,
    case when m.sender_id is null then 'finder' else 'owner' end::text,
    m.content,
    m.created_at
  from public.messages m
  join public.scans s on s.id = m.scan_id
  join public.items i on i.id = s.item_id
  where i.qr_token = p_qr_token
    and i.qr_active = true
  order by m.created_at asc, m.id asc;
$fn$;

-- Owner: list only conversations belonging to the authenticated owner's
-- items. A conversation is identified by item_id, even though the existing
-- messages table stores its relationship through scans.
create or replace function public.get_owner_message_conversations()
returns table (
  item_id uuid,
  item_name text,
  latest_message text,
  latest_sender_type text,
  latest_message_at timestamptz
)
language sql
security definer
set search_path = public
stable
as $fn$
  select
    i.id,
    i.name,
    latest.content,
    case when latest.sender_id is null then 'finder' else 'owner' end::text,
    latest.created_at
  from public.items i
  cross join lateral (
    select m.content, m.sender_id, m.created_at
    from public.messages m
    join public.scans s on s.id = m.scan_id
    where s.item_id = i.id
    order by m.created_at desc, m.id desc
    limit 1
  ) latest
  where i.user_id = auth.uid()
  order by latest.created_at desc;
$fn$;

-- Owner: read the full history for one of the authenticated owner's items.
create or replace function public.get_owner_messages(p_item_id uuid)
returns table (
  id uuid,
  sender_type text,
  message text,
  created_at timestamptz
)
language sql
security definer
set search_path = public
stable
as $fn$
  select
    m.id,
    case when m.sender_id is null then 'finder' else 'owner' end::text,
    m.content,
    m.created_at
  from public.messages m
  join public.scans s on s.id = m.scan_id
  join public.items i on i.id = s.item_id
  where i.id = p_item_id
    and i.user_id = auth.uid()
  order by m.created_at asc, m.id asc;
$fn$;

-- Owner: reply only to a conversation for an item they own.
create or replace function public.send_owner_message(
  p_item_id uuid,
  p_message text
)
returns table (
  id uuid,
  sender_type text,
  message text,
  created_at timestamptz
)
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_scan_id uuid;
  v_message text;
begin
  if p_item_id is null then
    raise exception 'INVALID_ITEM';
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
    from public.items i
    where i.id = p_item_id
      and i.user_id = auth.uid()
  ) then
    raise exception 'UNAUTHORIZED_ITEM';
  end if;

  v_scan_id := public.ensure_message_scan(p_item_id);

  return query
  insert into public.messages (scan_id, sender_id, content)
  values (v_scan_id, auth.uid(), v_message)
  returning
    public.messages.id,
    'owner'::text,
    public.messages.content,
    public.messages.created_at;
end;
$fn$;

revoke all on function public.send_finder_message(uuid, text) from public;
revoke all on function public.get_public_messages_by_qr_token(uuid) from public;
revoke all on function public.get_owner_message_conversations() from public;
revoke all on function public.get_owner_messages(uuid) from public;
revoke all on function public.send_owner_message(uuid, text) from public;

grant execute on function public.send_finder_message(uuid, text) to anon, authenticated;
grant execute on function public.get_public_messages_by_qr_token(uuid) to anon, authenticated;
grant execute on function public.get_owner_message_conversations() to authenticated;
grant execute on function public.get_owner_messages(uuid) to authenticated;
grant execute on function public.send_owner_message(uuid, text) to authenticated;