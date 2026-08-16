-- SafeTag notification event migration
-- ---------------------------------------------------------------------------
-- Creates exactly one owner notification for each anonymous finder message
-- and each QR scan event.
--
-- Apply after schema.sql and the updated messaging.sql.
-- This is database-side logic only: it does not change message/QR UI,
-- authentication, RLS policies, or the notification UI.
-- ---------------------------------------------------------------------------

-- One notification per message and one notification per scan.
alter table public.notifications
  add column if not exists message_id uuid references public.messages (id) on delete cascade;

alter table public.notifications
  add column if not exists scan_id uuid references public.scans (id) on delete cascade;

create unique index if not exists notifications_message_id_uidx
  on public.notifications (message_id)
  where message_id is not null;

create unique index if not exists notifications_scan_id_uidx
  on public.notifications (scan_id)
  where scan_id is not null;

-- ---------------------------------------------------------------------------
-- Finder message -> item owner notification
-- ---------------------------------------------------------------------------
create or replace function public.notify_item_owner_of_finder_message()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $fn$
declare
  v_item_id uuid;
  v_owner_id uuid;
  v_item_name text;
begin
  -- Owner messages have a sender_id. Only anonymous finder messages should
  -- create an owner notification.
  if new.sender_id is not null then
    return new;
  end if;

  select i.id, i.user_id, i.name
    into v_item_id, v_owner_id, v_item_name
  from public.scans s
  join public.items i on i.id = s.item_id
  where s.id = new.scan_id;

  if v_item_id is null or v_owner_id is null then
    return new;
  end if;

  begin
    insert into public.notifications (
      user_id,
      item_id,
      message_id,
      type,
      title,
      body
    )
    values (
      v_owner_id,
      v_item_id,
      new.id,
      'message',
      '새 메시지가 도착했습니다',
      v_item_name || '에 새 메시지가 도착했습니다.\n\n' || new.content
    )
    -- `message_id` is protected by a partial unique index. Include the same
    -- predicate in the conflict target so PostgreSQL can infer that index.
    on conflict (message_id) where message_id is not null do nothing;
  exception when others then
    -- Notification creation must never roll back the original message.
    null;
  end;

  return new;
end;
$fn$;

drop trigger if exists notify_item_owner_of_finder_message on public.messages;
create trigger notify_item_owner_of_finder_message
after insert on public.messages
for each row
execute function public.notify_item_owner_of_finder_message();

-- ---------------------------------------------------------------------------
-- QR scan -> item owner notification
-- ---------------------------------------------------------------------------
create or replace function public.notify_item_owner_of_scan()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $fn$
declare
  v_owner_id uuid;
  v_item_name text;
begin
  select i.user_id, i.name
    into v_owner_id, v_item_name
  from public.items i
  where i.id = new.item_id;

  -- A deleted/invalid item cannot produce a notification.
  if v_owner_id is null then
    return new;
  end if;

  begin
    insert into public.notifications (
      user_id,
      item_id,
      scan_id,
      type,
      title,
      body
    )
    values (
      v_owner_id,
      new.item_id,
      new.id,
      'scan',
      'QR 코드가 스캔되었습니다',
      v_item_name || '의 QR 코드가 스캔되었습니다.'
    )
    -- `scan_id` is also protected by a partial unique index.
    on conflict (scan_id) where scan_id is not null do nothing;
  exception when others then
    -- Notification creation must never roll back the original scan.
    null;
  end;

  return new;
end;
$fn$;

drop trigger if exists notify_item_owner_of_scan on public.scans;
create trigger notify_item_owner_of_scan
after insert on public.scans
for each row
execute function public.notify_item_owner_of_scan();
