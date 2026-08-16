-- SafeTag messaging feature
-- ---------------------------------------------------------------------------
-- Additive messaging migration. This uses the existing `scans` and `messages`
-- tables from schema.sql and adds only a private conversation token to scans.
-- It does not alter auth, storage, items, the public item lookup RPC, or
-- unrelated RLS policies.
--
-- Run this file in the Supabase SQL Editor after the existing messaging.sql
-- has been applied. It is safe to re-run.
--
-- QR tokens identify public items only. Finder conversation access requires
-- the separate server-generated `conversation_token` stored on a scan row.
-- ---------------------------------------------------------------------------

-- Each finder conversation gets its own unpredictable server-generated token.
-- Existing scans are backfilled so existing message rows remain addressable
-- by authenticated owners, but no old public conversation access is retained.
alter table public.scans
  add column if not exists conversation_token uuid default gen_random_uuid();

update public.scans
   set conversation_token = gen_random_uuid()
 where conversation_token is null;

alter table public.scans
  alter column conversation_token set default gen_random_uuid(),
  alter column conversation_token set not null;

create unique index if not exists scans_conversation_token_uidx
  on public.scans (conversation_token);

-- Notifications created by the scan event are keyed to the scan itself so
-- one scan can produce at most one owner notification.
alter table public.notifications
  add column if not exists scan_id uuid references public.scans (id) on delete cascade;

create unique index if not exists notifications_scan_id_uidx
  on public.notifications (scan_id)
  where scan_id is not null;

-- Remove the old QR-only public read function and old finder sender signature.
-- QR token alone must never authorize conversation history or message writes.
drop function if exists public.get_public_messages_by_qr_token(uuid);
drop function if exists public.send_finder_message(uuid, text);

-- Return a fresh private conversation credential for a valid active QR item.
-- The scan notification itself is created by the scans INSERT trigger in
-- message-notification.sql so the event has one canonical notification path.
create or replace function public.start_finder_conversation(p_qr_token uuid)
returns table (
  conversation_token uuid
)
language plpgsql
security definer
set search_path = public, pg_temp
as $fn$
declare
  v_item_id uuid;
  v_conversation_token uuid;
begin
  if p_qr_token is null then
    raise exception 'INVALID_QR_TOKEN';
  end if;

  select i.id
    into v_item_id
  from public.items i
  where i.qr_token = p_qr_token
    and i.qr_active = true;

  if v_item_id is null then
    raise exception 'INVALID_OR_INACTIVE_QR';
  end if;

  v_conversation_token := gen_random_uuid();

  insert into public.scans (item_id, scanned_by, conversation_token)
  values (v_item_id, null, v_conversation_token);

  return query select v_conversation_token;
end;
$fn$;

-- Finder: send only to the private conversation represented by both tokens.
create or replace function public.send_finder_message(
  p_qr_token uuid,
  p_conversation_token uuid,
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
set search_path = public, pg_temp
as $fn$
declare
  v_scan_id uuid;
  v_message text;
begin
  if p_qr_token is null or p_conversation_token is null then
    raise exception 'INVALID_CONVERSATION';
  end if;

  v_message := btrim(coalesce(p_message, ''));

  if char_length(v_message) = 0 then
    raise exception 'EMPTY_MESSAGE';
  end if;

  if char_length(v_message) > 1000 then
    raise exception 'MESSAGE_TOO_LONG';
  end if;

  select s.id
    into v_scan_id
    from public.scans s
    join public.items i on i.id = s.item_id
   where i.qr_token = p_qr_token
     and i.qr_active = true
     and s.conversation_token = p_conversation_token;

  if v_scan_id is null then
    raise exception 'INVALID_CONVERSATION';
  end if;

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

-- Finder: read only the private conversation identified by both tokens.
create or replace function public.get_public_messages_by_conversation(
  p_qr_token uuid,
  p_conversation_token uuid
)
returns table (
  id uuid,
  sender_type text,
  message text,
  created_at timestamptz
)
language sql
security definer
set search_path = public, pg_temp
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
    and s.conversation_token = p_conversation_token
  order by m.created_at asc, m.id asc;
$fn$;

-- Owner: list every conversation belonging to the authenticated owner's
-- items. The scan id is an owner-only conversation selector; it is never
-- returned by the public finder RPCs.
drop function if exists public.get_owner_message_conversations();

create or replace function public.get_owner_message_conversations()
returns table (
  conversation_id uuid,
  item_id uuid,
  item_name text,
  latest_message text,
  latest_sender_type text,
  latest_message_at timestamptz
)
language sql
security definer
set search_path = public, pg_temp
stable
as $fn$
  select
    s.id,
    i.id,
    i.name,
    latest.content,
    case when latest.sender_id is null then 'finder' else 'owner' end::text,
    latest.created_at
  from public.scans s
  join public.items i on i.id = s.item_id
  cross join lateral (
    select m.content, m.sender_id, m.created_at
    from public.messages m
    where m.scan_id = s.id
    order by m.created_at desc, m.id desc
    limit 1
  ) latest
  where i.user_id = auth.uid()
  order by latest.created_at desc;
$fn$;

-- Owner: read the full history for one authenticated owner's conversation.
drop function if exists public.get_owner_messages(uuid);

create or replace function public.get_owner_messages(p_conversation_id uuid)
returns table (
  id uuid,
  sender_type text,
  message text,
  created_at timestamptz
)
language sql
security definer
set search_path = public, pg_temp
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
  where s.id = p_conversation_id
    and i.user_id = auth.uid()
  order by m.created_at asc, m.id asc;
$fn$;

-- Owner: reply only to a conversation for an item they own.
drop function if exists public.send_owner_message(uuid, text);

create or replace function public.send_owner_message(
  p_conversation_id uuid,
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
set search_path = public, pg_temp
as $fn$
declare
  v_message text;
begin
  if p_conversation_id is null then
    raise exception 'INVALID_CONVERSATION';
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
      and i.user_id = auth.uid()
  ) then
    raise exception 'UNAUTHORIZED_CONVERSATION';
  end if;

  return query
  insert into public.messages (scan_id, sender_id, content)
  values (p_conversation_id, auth.uid(), v_message)
  returning
    public.messages.id,
    'owner'::text,
    public.messages.content,
    public.messages.created_at;
end;
$fn$;

revoke all on function public.start_finder_conversation(uuid) from public;
revoke all on function public.send_finder_message(uuid, uuid, text) from public;
revoke all on function public.get_public_messages_by_conversation(uuid, uuid) from public;
revoke all on function public.get_owner_message_conversations() from public;
revoke all on function public.get_owner_messages(uuid) from public;
revoke all on function public.send_owner_message(uuid, text) from public;

grant execute on function public.start_finder_conversation(uuid) to anon, authenticated;
grant execute on function public.send_finder_message(uuid, uuid, text) to anon, authenticated;
grant execute on function public.get_public_messages_by_conversation(uuid, uuid) to anon, authenticated;
grant execute on function public.get_owner_message_conversations() to authenticated;
grant execute on function public.get_owner_messages(uuid) to authenticated;
grant execute on function public.send_owner_message(uuid, text) to authenticated;
