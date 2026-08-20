-- SafeTag message read/unread state.
-- `read_at` belongs to the recipient side of a message. Finder messages
-- (sender_id IS NULL) can therefore be marked read by the authenticated
-- owner of the related item without changing the sender's state.

alter table public.messages
  add column if not exists read_at timestamptz;

create index if not exists messages_scan_sender_read_idx
  on public.messages (scan_id, sender_id, read_at);

drop function if exists public.get_owner_message_conversations();
drop function if exists public.get_owner_messages(uuid);

create or replace function public.get_owner_message_conversations()
returns table (
  conversation_id uuid,
  item_id uuid,
  item_name text,
  latest_message text,
  latest_sender_type text,
  latest_message_at timestamptz,
  unread_count bigint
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
    latest.created_at,
    coalesce(unread.unread_count, 0)::bigint
  from public.scans s
  join public.items i on i.id = s.item_id
  cross join lateral (
    select m.content, m.sender_id, m.created_at
    from public.messages m
    where m.scan_id = s.id
    order by m.created_at desc, m.id desc
    limit 1
  ) latest
  left join lateral (
    select count(*)::bigint as unread_count
    from public.messages m
    where m.scan_id = s.id
      and m.sender_id is null
      and m.read_at is null
  ) unread on true
  where i.user_id = auth.uid()
  order by latest.created_at desc;
$fn$;

create or replace function public.get_owner_messages(p_conversation_id uuid)
returns table (
  id uuid,
  sender_type text,
  message text,
  created_at timestamptz,
  read_at timestamptz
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
    m.created_at,
    m.read_at
  from public.messages m
  join public.scans s on s.id = m.scan_id
  join public.items i on i.id = s.item_id
  where s.id = p_conversation_id
    and i.user_id = auth.uid()
  order by m.created_at asc, m.id asc;
$fn$;

create or replace function public.mark_owner_message_read(p_message_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $fn$
begin
  if auth.uid() is null or p_message_id is null then
    return false;
  end if;

  update public.messages m
     set read_at = coalesce(m.read_at, now())
   where m.id = p_message_id
     and m.sender_id is null
     and exists (
       select 1
       from public.scans s
       join public.items i on i.id = s.item_id
       where s.id = m.scan_id
         and i.user_id = auth.uid()
     );

  return found;
end;
$fn$;

create or replace function public.mark_owner_conversation_read(p_conversation_id uuid)
returns bigint
language plpgsql
security definer
set search_path = public, pg_temp
as $fn$
declare
  v_updated bigint := 0;
begin
  if auth.uid() is null or p_conversation_id is null then
    return 0;
  end if;

  update public.messages m
     set read_at = coalesce(m.read_at, now())
   where m.scan_id = p_conversation_id
     and m.sender_id is null
     and m.read_at is null
     and exists (
       select 1
       from public.scans s
       join public.items i on i.id = s.item_id
       where s.id = m.scan_id
         and i.user_id = auth.uid()
     );

  get diagnostics v_updated = row_count;
  return v_updated;
end;
$fn$;

create or replace function public.mark_all_owner_messages_read()
returns bigint
language plpgsql
security definer
set search_path = public, pg_temp
as $fn$
declare
  v_updated bigint := 0;
begin
  if auth.uid() is null then
    return 0;
  end if;

  update public.messages m
     set read_at = coalesce(m.read_at, now())
   where m.sender_id is null
     and m.read_at is null
     and exists (
       select 1
       from public.scans s
       join public.items i on i.id = s.item_id
       where s.id = m.scan_id
         and i.user_id = auth.uid()
     );

  get diagnostics v_updated = row_count;
  return v_updated;
end;
$fn$;

revoke all on function public.mark_owner_message_read(uuid) from public;
revoke all on function public.mark_owner_conversation_read(uuid) from public;
revoke all on function public.mark_all_owner_messages_read() from public;

grant execute on function public.mark_owner_message_read(uuid) to authenticated;
grant execute on function public.mark_owner_conversation_read(uuid) to authenticated;
grant execute on function public.mark_all_owner_messages_read() to authenticated;
