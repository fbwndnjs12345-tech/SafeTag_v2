-- D1: one finder report -> one owner notification (one push).
-- Additive: replaces only the body of notify_item_owner_of_finder_message().
-- The scan trigger, tables, indexes, RLS and policies are NOT touched.
-- Rollback: 20261221120000_merge_finder_report_notifications.rollback.sql
--
-- Behaviour:
--  A) First finder message of a scan: if the owner still has an UNREAD 'scan'
--     notification for that scan (<= 30 min old) and push for scans is enabled,
--     fold the message into that row (type -> 'message', message_id -> new message).
--     UPDATE does not dispatch another push, so the report produces exactly one push.
--  B) Burst: a further finder message in the same scan within 2 minutes while the
--     previous message notification is still unread updates that row (no new push).
--  C) Otherwise: insert a normal 'message' notification exactly as before.
-- Failures never block the message insert; they are logged with RAISE WARNING.

create or replace function public.notify_item_owner_of_finder_message()
returns trigger
language plpgsql
security definer
set search_path = public, pg_catalog
as $fn$
declare
  v_item_id uuid;
  v_owner_id uuid;
  v_item_name text;
  v_scan_push_ok boolean;
  v_prior_finder_messages integer;
  v_target_id uuid;
  v_prev_flag text;
  v_merged boolean := false;
begin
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

  -- serialize concurrent finder messages of the same scan
  perform pg_advisory_xact_lock(hashtextextended('finder-report:' || new.scan_id::text, 0));

  -- (A) first finder message -> fold into the unread scan notification
  select count(*) into v_prior_finder_messages
  from public.messages m
  where m.scan_id = new.scan_id
    and m.sender_id is null
    and m.id <> new.id;

  if v_prior_finder_messages = 0 then
    select coalesce(u.scan_notifications_enabled, true)
       and coalesce(u.push_notifications_enabled, true)
       and coalesce(u.push_scan_notifications_enabled, true)
      into v_scan_push_ok
    from public.users u
    where u.id = v_owner_id;

    if coalesce(v_scan_push_ok, true) then
      select n.id into v_target_id
      from public.notifications n
      where n.scan_id = new.scan_id
        and n.user_id = v_owner_id
        and n.type = 'scan'
        and n."read" = false
        and n.created_at > now() - interval '30 minutes'
      limit 1;

      if v_target_id is not null then
        begin
          v_prev_flag := current_setting('safetag.internal_system', true);
          perform set_config('safetag.internal_system', '1', true);
          update public.notifications
             set type = 'message',
                 title = '새 메시지가 도착했습니다',
                 body = v_item_name || '에 새 메시지가 도착했습니다.',
                 message_id = new.id,
                 "read" = false,
                 updated_at = now()
           where id = v_target_id;
          perform set_config('safetag.internal_system', coalesce(v_prev_flag, ''), true);
          v_merged := true;
        exception when others then
          perform set_config('safetag.internal_system', coalesce(v_prev_flag, ''), true);
          raise warning 'finder notification fold failed (message %): % [%]', new.id, sqlerrm, sqlstate;
        end;
      end if;
    end if;
  end if;

  if v_merged then
    return new;
  end if;

  -- (B) burst: previous finder message of this scan within 2 minutes, notification unread
  v_target_id := null;
  select n.id into v_target_id
  from public.notifications n
  join public.messages pm on pm.id = n.message_id
  where n.user_id = v_owner_id
    and n.type = 'message'
    and n."read" = false
    and pm.scan_id = new.scan_id
    and pm.sender_id is null
    and pm.id <> new.id
    and pm.created_at > now() - interval '2 minutes'
  order by pm.created_at desc
  limit 1;

  if v_target_id is not null then
    begin
      v_prev_flag := current_setting('safetag.internal_system', true);
      perform set_config('safetag.internal_system', '1', true);
      update public.notifications
         set message_id = new.id,
             body = v_item_name || '에 새 메시지가 계속 도착하고 있습니다.',
             updated_at = now()
       where id = v_target_id;
      perform set_config('safetag.internal_system', coalesce(v_prev_flag, ''), true);
      return new;
    exception when others then
      perform set_config('safetag.internal_system', coalesce(v_prev_flag, ''), true);
      raise warning 'finder notification burst merge failed (message %): % [%]', new.id, sqlerrm, sqlstate;
    end;
  end if;

  -- (C) normal notification (unchanged behaviour)
  insert into public.notifications(user_id, item_id, message_id, type, title, body)
  values (v_owner_id, v_item_id, new.id, 'message', '새 메시지가 도착했습니다', v_item_name || '에 새 메시지가 도착했습니다.')
  on conflict (message_id) where message_id is not null do nothing;

  return new;
exception when others then
  raise warning 'notify_item_owner_of_finder_message failed (message %): % [%]', new.id, sqlerrm, sqlstate;
  return new;
end;
$fn$;
