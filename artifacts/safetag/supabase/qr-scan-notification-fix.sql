-- SafeTag QR scan notification repair migration
-- ---------------------------------------------------------------------------
-- Purpose: make the existing scans -> owner notification path explicit and
-- idempotent without changing QR validation, scan creation, RLS, or UI.
-- Apply after schema.sql. It is safe to re-run.
--
-- The scan flow already writes to public.scans through
-- start_finder_conversation(). This migration only guarantees that the
-- corresponding owner notification trigger/function exists on that table.
-- Notification failures are intentionally isolated so a notification problem
-- can never roll back the original scan INSERT.
-- ---------------------------------------------------------------------------

alter table public.notifications
  add column if not exists scan_id uuid references public.scans (id) on delete cascade;

create unique index if not exists notifications_scan_id_uidx
  on public.notifications (scan_id)
  where scan_id is not null;

create or replace function public.notify_item_owner_of_scan()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $fn$
declare
  v_owner_id uuid;
begin
  -- Resolve the owner from the actual scan target. Do not trust client input
  -- for notification ownership.
  select i.user_id
    into v_owner_id
  from public.items i
  where i.id = new.item_id;

  -- Invalid/deleted item: keep the scan intact and do nothing else.
  if v_owner_id is null then
    return new;
  end if;

  -- If an authenticated owner scans their own item, do not notify that user.
  if new.scanned_by is not null and new.scanned_by = v_owner_id then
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
      'QR 코드가 스캔되었습니다.'
    )
    on conflict (scan_id) where scan_id is not null do nothing;
  exception when others then
    -- Notification delivery is ancillary to the scan event. Never turn a
    -- notification error into a failed QR scan.
    null;
  end;

  return new;
end;
$fn$;

revoke all on function public.notify_item_owner_of_scan() from public;

-- Recreate the trigger so production is guaranteed to use the function above.
drop trigger if exists notify_item_owner_of_scan on public.scans;
create trigger notify_item_owner_of_scan
after insert on public.scans
for each row
execute function public.notify_item_owner_of_scan();
