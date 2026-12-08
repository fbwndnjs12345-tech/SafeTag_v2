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

rollback;
