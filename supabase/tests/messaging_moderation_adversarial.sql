-- Structural adversarial checks for SafeTag conversation moderation.
-- Run with: psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/tests/messaging_moderation_adversarial.sql
begin;

do $test$
declare
  v_definition text;
  v_rls boolean;
begin
  if has_function_privilege('anon','public.block_owner_scan_conversation(uuid)','EXECUTE') then
    raise exception 'FAIL: anon can execute owner block RPC';
  end if;
  if has_function_privilege('anon','public.submit_conversation_report(uuid,text)','EXECUTE') then
    raise exception 'FAIL: anon can submit authenticated owner reports';
  end if;
  if has_function_privilege('anon','public.admin_block_scan_conversation(uuid,text)','EXECUTE') then
    raise exception 'FAIL: anon can execute admin block RPC';
  end if;
  if has_function_privilege('anon','public.admin_unblock_scan_conversation(uuid)','EXECUTE') then
    raise exception 'FAIL: anon can execute admin unblock RPC';
  end if;
  if not has_function_privilege('anon','public.get_public_conversation_status(uuid,uuid)','EXECUTE') then
    raise exception 'FAIL: public blocked-status RPC is not executable by anon';
  end if;
  if not has_function_privilege('anon','public.send_finder_message(uuid,uuid,text)','EXECUTE') then
    raise exception 'FAIL: public finder message RPC is not executable by anon';
  end if;

  v_definition := pg_get_functiondef('public.send_finder_message(uuid,uuid,text)'::regprocedure);
  if position('CONVERSATION_BLOCKED' in v_definition) = 0
     or position('FOR UPDATE OF S' in upper(v_definition)) = 0
     or position('is_blocked' in v_definition) = 0 then
    raise exception 'FAIL: finder send is missing locked server-side block enforcement';
  end if;

  v_definition := pg_get_functiondef('public.block_owner_scan_conversation(uuid)'::regprocedure);
  if position('i.user_id' in v_definition) = 0
     or position('auth.uid()' in v_definition) = 0 then
    raise exception 'FAIL: owner block RPC is missing item ownership verification';
  end if;

  v_definition := pg_get_functiondef('public.update_finder_scan_location(uuid,uuid,double precision,double precision,double precision)'::regprocedure);
  if position('CONVERSATION_BLOCKED' in v_definition) = 0
     or position('is_blocked' in v_definition) = 0 then
    raise exception 'FAIL: blocked conversations can still write finder locations';
  end if;

  v_definition := pg_get_functiondef('public.mark_finder_scan_location_unavailable(uuid,uuid)'::regprocedure);
  if position('CONVERSATION_BLOCKED' in v_definition) = 0
     or position('is_blocked' in v_definition) = 0 then
    raise exception 'FAIL: blocked conversations can still update location status';
  end if;

  select c.relrowsecurity into v_rls
  from pg_class c
  join pg_namespace n on n.oid=c.relnamespace
  where n.nspname='public' and c.relname='admin_reports';
  if coalesce(v_rls,false) is not true then
    raise exception 'FAIL: admin_reports RLS is disabled';
  end if;

  if exists (
    select 1 from pg_policies
    where schemaname='public'
      and tablename='admin_reports'
      and cmd in ('INSERT','UPDATE','DELETE','ALL')
      and ('anon'=any(roles) or 'authenticated'=any(roles) or 'public'=any(roles))
      and coalesce(qual,'true') <> 'false'
      and coalesce(with_check,'true') <> 'false'
  ) then
    raise exception 'FAIL: an unsafe client write policy exists on admin_reports';
  end if;

  if not exists (
    select 1 from information_schema.columns
    where table_schema='public' and table_name='admin_reports'
      and column_name='conversation_id'
  ) then
    raise exception 'FAIL: moderation report has no conversation linkage';
  end if;
end;
$test$;

do $functional$
declare
  v_user uuid;
  v_admin uuid;
  v_item uuid;
  v_qr uuid;
  v_scan uuid;
  v_conversation uuid;
  v_report text;
begin
  select id into v_user from public.users order by created_at limit 1;
  if v_user is null then raise exception 'TEST_SETUP: no user available'; end if;

  insert into public.items(user_id,name)
  values(v_user,'__safetag_moderation_test_item__')
  returning id,qr_token into v_item,v_qr;
  insert into public.scans(item_id)
  values(v_item)
  returning id,conversation_token into v_scan,v_conversation;

  perform set_config('request.jwt.claim.sub',v_user::text,true);
  if public.block_owner_scan_conversation(v_scan) is not true then
    raise exception 'FAIL: owner block did not return true';
  end if;
  if not exists(select 1 from public.scans where id=v_scan and is_blocked) then
    raise exception 'FAIL: block status not persisted';
  end if;

  v_report:=public.submit_conversation_report(v_scan,'기타 안전 문제');
  if not exists(select 1 from public.admin_reports where id=v_report
      and conversation_id=v_scan and reporter_user_id=v_user
      and report_reason='기타 안전 문제') then
    raise exception 'FAIL: report metadata was not persisted';
  end if;

  perform set_config('request.jwt.claim.sub','',true);
  begin
    perform * from public.send_finder_message(v_qr,v_conversation,'blocked send test');
    raise exception 'FAIL: blocked finder send unexpectedly succeeded';
  exception when others then
    if position('CONVERSATION_BLOCKED' in sqlerrm)=0 then raise; end if;
  end;
  begin
    perform public.update_finder_scan_location(v_qr,v_conversation,37.5665,126.9780,10);
    raise exception 'FAIL: blocked finder location update unexpectedly succeeded';
  exception when others then
    if position('CONVERSATION_BLOCKED' in sqlerrm)=0 then raise; end if;
  end;
  begin
    perform public.mark_finder_scan_location_unavailable(v_qr,v_conversation);
    raise exception 'FAIL: blocked finder location status update unexpectedly succeeded';
  exception when others then
    if position('CONVERSATION_BLOCKED' in sqlerrm)=0 then raise; end if;
  end;
  perform set_config('request.jwt.claim.sub',v_user::text,true);
  begin
    perform public.submit_conversation_report(v_scan,'임의로 조작한 사유');
    raise exception 'FAIL: invalid report reason unexpectedly succeeded';
  exception when others then
    if position('INVALID_REPORT_REASON' in sqlerrm)=0 then raise; end if;
  end;

  select user_id into v_admin from public.admins order by created_at limit 1;
  if v_admin is not null then
    perform set_config('request.jwt.claim.sub',v_admin::text,true);
    perform * from public.admin_list_message_sender_groups('',null,5,0);
    perform * from public.admin_list_reports('', '', 5, 0);
  end if;
end;
$functional$;

rollback;
