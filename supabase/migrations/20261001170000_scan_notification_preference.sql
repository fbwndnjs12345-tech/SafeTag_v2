-- Persist and enforce the user's QR scan notification preference.
alter table public.users
  add column if not exists scan_notifications_enabled boolean not null default true;

create or replace function public.notify_item_owner_of_scan()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $fn$
declare
  v_owner_id uuid;
  v_enabled boolean;
begin
  select i.user_id into v_owner_id
  from public.items i
  where i.id = new.item_id;

  if v_owner_id is null then return new; end if;
  if new.scanned_by is not null and new.scanned_by = v_owner_id then return new; end if;

  select coalesce(scan_notifications_enabled, true)
    into v_enabled
  from public.users
  where id = v_owner_id;

  if not coalesce(v_enabled, true) then return new; end if;

  begin
    insert into public.notifications (
      user_id, item_id, scan_id, type, title, body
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
    null;
  end;

  return new;
end;
$fn$;

revoke all on function public.notify_item_owner_of_scan() from public;
