-- SafeTag messaging moderation hardening.
-- Owner blocks and reports are enforced by database RPCs, not client-side row writes.
begin;

alter table public.scans
  add column if not exists is_blocked boolean not null default false,
  add column if not exists blocked_at timestamptz,
  add column if not exists blocked_reason text,
  add column if not exists blocked_by uuid references public.users(id) on delete set null;

create index if not exists scans_blocked_item_idx
  on public.scans(item_id, is_blocked, created_at desc);

create table if not exists public.admin_reports (
  id text primary key,
  report_type text not null,
  email text not null,
  message text not null,
  page_url text,
  status text not null default 'open' check (status in ('open','reviewing','resolved','dismissed')),
  admin_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  resolved_at timestamptz,
  resolved_by uuid references public.users(id) on delete set null
);
alter table public.admin_reports
  add column if not exists conversation_id uuid references public.scans(id) on delete set null,
  add column if not exists reporter_user_id uuid references public.users(id) on delete set null,
  add column if not exists report_reason text;

create index if not exists admin_reports_conversation_idx
  on public.admin_reports(conversation_id, created_at desc)
  where conversation_id is not null;
create index if not exists admin_reports_reporter_idx
  on public.admin_reports(reporter_user_id, created_at desc)
  where reporter_user_id is not null;

alter table public.admin_reports enable row level security;
revoke all on table public.admin_reports from public, anon, authenticated;
grant all on table public.admin_reports to service_role;

create table if not exists public.admin_audit_logs (
  id bigint generated always as identity primary key,
  actor_id uuid references public.users(id) on delete set null,
  action text not null,
  target_type text,
  target_id text,
  summary text not null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
alter table public.admin_audit_logs enable row level security;
revoke all on table public.admin_audit_logs from public, anon, authenticated;
grant all on table public.admin_audit_logs to service_role;

-- Owner-only block operation. The row lock serializes a block against an in-flight finder send.
create or replace function public.block_owner_scan_conversation(p_conversation_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_scan_id uuid;
begin
  if (select auth.uid()) is null then raise exception 'AUTH_REQUIRED'; end if;
  perform set_config('safetag.internal_system','1',true);
  update public.scans s
     set is_blocked = true,
         blocked_at = coalesce(s.blocked_at, now()),
         blocked_reason = '소유자 요청으로 대화 차단',
         blocked_by = (select auth.uid()),
         updated_at = now()
   where s.id = p_conversation_id
     and exists (
       select 1 from public.items i
       where i.id = s.item_id and i.user_id = (select auth.uid())
     )
  returning s.id into v_scan_id;
  if v_scan_id is null then raise exception 'UNAUTHORIZED_CONVERSATION'; end if;
  return true;
end;
$function$;

-- Finder status endpoint reveals only whether this exact QR/token pair is blocked.
create or replace function public.get_public_conversation_status(
  p_qr_token uuid,
  p_conversation_token uuid
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $function$
  select coalesce((
    select s.is_blocked
    from public.scans s
    join public.items i on i.id = s.item_id
    where i.qr_token = p_qr_token
      and i.qr_active = true
      and s.conversation_token = p_conversation_token
    limit 1
  ), false);
$function$;

-- Authenticated item owners can report only conversations attached to their own items.
create or replace function public.submit_conversation_report(
  p_conversation_id uuid,
  p_reason text
)
returns text
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_report_id text;
  v_email text;
begin
  if (select auth.uid()) is null then raise exception 'AUTH_REQUIRED'; end if;
  if p_reason is null or p_reason not in (
    '부적절한 메시지 또는 행동',
    '사기 또는 금전 요구',
    '개인정보 노출 또는 악용',
    '기타 안전 문제'
  ) then raise exception 'INVALID_REPORT_REASON'; end if;

  perform pg_advisory_xact_lock(hashtextextended((select auth.uid())::text, 0));
  if (
    select count(*) from public.admin_reports r
    where r.reporter_user_id = (select auth.uid())
      and r.created_at >= now() - interval '1 hour'
  ) >= 5 then
    raise exception 'REPORT_RATE_LIMITED';
  end if;

  if not exists (
    select 1
    from public.scans s
    join public.items i on i.id = s.item_id
    where s.id = p_conversation_id
      and i.user_id = (select auth.uid())
  ) then
    raise exception 'UNAUTHORIZED_CONVERSATION';
  end if;

  v_report_id := 'msg-' || replace(gen_random_uuid()::text, '-', '');
  v_email := coalesce(nullif(auth.jwt() ->> 'email', ''), '비공개');
  insert into public.admin_reports (
    id, report_type, email, message, page_url, conversation_id,
    reporter_user_id, report_reason
  ) values (
    v_report_id, '대화 신고', v_email, p_reason, null, p_conversation_id,
    (select auth.uid()), p_reason
  );
  return v_report_id;
end;
$function$;

-- Admin moderation RPCs are permission-gated and auditable.
create or replace function public.admin_block_scan_conversation(
  p_conversation_id uuid,
  p_reason text default '관리자 운영 조치'
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_scan_id uuid;
begin
  if (select auth.uid()) is null
     or not public.is_safetag_admin()
     or not public.admin_has_permission('messages.manage') then
    raise exception 'ADMIN_FORBIDDEN';
  end if;
  perform set_config('safetag.internal_system','1',true);
  update public.scans s
     set is_blocked = true,
         blocked_at = coalesce(s.blocked_at, now()),
         blocked_reason = left(coalesce(nullif(btrim(p_reason), ''), '관리자 운영 조치'), 300),
         blocked_by = (select auth.uid()),
         updated_at = now()
   where s.id = p_conversation_id
  returning s.id into v_scan_id;
  if v_scan_id is null then raise exception 'CONVERSATION_NOT_FOUND'; end if;

  insert into public.admin_audit_logs(actor_id,action,target_type,target_id,summary,metadata)
  values((select auth.uid()),'message.block','scan',v_scan_id::text,'대화방을 차단했습니다.',
    jsonb_build_object('reason',left(coalesce(nullif(btrim(p_reason),''),'관리자 운영 조치'),300)));
  return true;
end;
$function$;

create or replace function public.admin_unblock_scan_conversation(p_conversation_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_scan_id uuid;
begin
  if (select auth.uid()) is null
     or not public.is_safetag_admin()
     or not public.admin_has_permission('messages.manage') then
    raise exception 'ADMIN_FORBIDDEN';
  end if;
  perform set_config('safetag.internal_system','1',true);
  update public.scans s
     set is_blocked = false,
         blocked_at = null,
         blocked_reason = null,
         blocked_by = null,
         updated_at = now()
   where s.id = p_conversation_id
  returning s.id into v_scan_id;
  if v_scan_id is null then raise exception 'CONVERSATION_NOT_FOUND'; end if;

  insert into public.admin_audit_logs(actor_id,action,target_type,target_id,summary,metadata)
  values((select auth.uid()),'message.unblock','scan',v_scan_id::text,'대화방 차단을 해제했습니다.','{}'::jsonb);
  return true;
end;
$function$;

-- Return the conversation id to the moderation console; the previous RPC omitted it.
drop function if exists public.admin_list_reports(text,text,integer,integer);
create function public.admin_list_reports(
  p_status text default '',
  p_search text default '',
  p_limit integer default 50,
  p_offset integer default 0
)
returns table(
  id text,
  report_type text,
  email text,
  message text,
  page_url text,
  status text,
  admin_note text,
  created_at timestamptz,
  updated_at timestamptz,
  resolved_at timestamptz,
  conversation_id uuid,
  reporter_user_id uuid,
  report_reason text,
  conversation_blocked boolean
)
language sql
stable
security definer
set search_path = ''
as $function$
  select r.id,r.report_type,r.email,r.message,r.page_url,r.status,r.admin_note,
         r.created_at,r.updated_at,r.resolved_at,r.conversation_id,r.reporter_user_id,r.report_reason,
         coalesce((select s.is_blocked from public.scans s where s.id=r.conversation_id),false)
  from public.admin_reports r
  where public.is_safetag_admin()
    and public.admin_has_permission('reports.view')
    and (nullif(btrim(p_status),'') is null or r.status=p_status)
    and (nullif(btrim(p_search),'') is null
      or r.id ilike '%'||btrim(p_search)||'%'
      or r.email ilike '%'||btrim(p_search)||'%'
      or r.message ilike '%'||btrim(p_search)||'%')
  order by r.created_at desc
  limit greatest(1,least(p_limit,100))
  offset greatest(p_offset,0);
$function$;

-- Correct the admin sender-group payload and enforce the granular messages.view permission.
drop function if exists public.admin_list_message_sender_groups(text, timestamptz, integer, integer);
create function public.admin_list_message_sender_groups(
  p_search text default '',
  p_since timestamptz default null,
  p_limit integer default 20,
  p_offset integer default 0
)
returns table(
  group_key text,
  sender_id uuid,
  sender_name text,
  sender_email text,
  message_count bigint,
  latest_message_id uuid,
  latest_message_at timestamptz,
  messages jsonb,
  total_count bigint
)
language sql
stable
security definer
set search_path = ''
as $function$
  with filtered as (
    select m.id,m.scan_id,m.sender_id,m.content,m.created_at,
           s.item_id,s.is_blocked,
           (s.latitude is not null and s.longitude is not null or nullif(s.location,'') is not null) as has_location,
           exists(
             select 1 from public.admin_reports r
             where r.conversation_id=s.id and r.status <> 'dismissed'
           ) as has_report,
           i.name as item_name,
           u.full_name as sender_name,
           u.email as sender_email
    from public.messages m
    join public.scans s on s.id=m.scan_id
    join public.items i on i.id=s.item_id
    left join public.users u on u.id=m.sender_id
    where public.is_safetag_admin()
      and public.admin_has_permission('messages.view')
      and (p_since is null or m.created_at>=p_since)
      and (
        nullif(btrim(p_search),'') is null
        or m.content ilike '%'||btrim(p_search)||'%'
        or m.id::text ilike '%'||btrim(p_search)||'%'
        or m.scan_id::text ilike '%'||btrim(p_search)||'%'
        or i.id::text ilike '%'||btrim(p_search)||'%'
        or i.name ilike '%'||btrim(p_search)||'%'
        or coalesce(u.full_name,'') ilike '%'||btrim(p_search)||'%'
        or coalesce(u.email,'') ilike '%'||btrim(p_search)||'%'
      )
  ),
  grouped as (
    select
      case when f.sender_id is null then 'guest:'||f.scan_id::text else f.sender_id::text end as group_key,
      f.sender_id,
      max(f.sender_name) as sender_name,
      max(f.sender_email) as sender_email,
      count(*) as message_count,
      (array_agg(f.id order by f.created_at desc,f.id desc))[1] as latest_message_id,
      max(f.created_at) as latest_message_at,
      jsonb_agg(
        jsonb_build_object(
          'id',f.id,
          'item_id',f.item_id,
          'scan_id',f.scan_id,
          'is_blocked',f.is_blocked,
          'has_report',f.has_report,
          'has_location',f.has_location,
          'item_name',f.item_name,
          'content',f.content,
          'created_at',f.created_at
        ) order by f.created_at desc,f.id desc
      ) as messages
    from filtered f
    group by f.sender_id,case when f.sender_id is null then f.scan_id end
  )
  select g.group_key,g.sender_id,g.sender_name,g.sender_email,g.message_count,
         g.latest_message_id,g.latest_message_at,g.messages,count(*) over() as total_count
  from grouped g
  order by g.latest_message_at desc,coalesce(g.sender_name,g.sender_email,'비회원'),g.group_key
  limit greatest(1,least(coalesce(p_limit,20),100))
  offset greatest(coalesce(p_offset,0),0);
$function$;
revoke all on function public.admin_list_message_sender_groups(text,timestamptz,integer,integer) from public,anon,authenticated;
grant execute on function public.admin_list_message_sender_groups(text,timestamptz,integer,integer) to authenticated;

-- Serialize finder sends per scan and enforce the block at the database boundary.
create or replace function public.send_finder_message(
  p_qr_token uuid,
  p_conversation_token uuid,
  p_message text
)
returns table(id uuid,sender_type text,message text,created_at timestamptz)
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_scan_id uuid;
  v_is_blocked boolean;
  v_message text;
  v_recent_messages integer;
begin
  if not public.is_service_feature_write_allowed('messages',null)
     or not public.is_service_feature_write_allowed('qr_scan',null)
     or not public.is_service_feature_write_allowed('public_qr',null) then
    raise exception 'SERVICE_FEATURE_DISABLED:messages';
  end if;
  if p_qr_token is null or p_conversation_token is null then
    raise exception 'INVALID_CONVERSATION';
  end if;
  v_message := btrim(coalesce(p_message,''));
  if char_length(v_message)=0 then raise exception 'EMPTY_MESSAGE'; end if;
  if char_length(v_message)>1000 then raise exception 'MESSAGE_TOO_LONG'; end if;

  select s.id,s.is_blocked
    into v_scan_id,v_is_blocked
  from public.scans s
  join public.items i on i.id=s.item_id
  where i.qr_token=p_qr_token
    and i.qr_active=true
    and s.conversation_token=p_conversation_token
  for update of s;
  if v_scan_id is null then raise exception 'INVALID_CONVERSATION'; end if;
  if v_is_blocked then raise exception 'CONVERSATION_BLOCKED'; end if;

  select count(*)::integer into v_recent_messages
  from public.messages m
  where m.scan_id=v_scan_id
    and m.created_at >= now() - interval '1 minute';
  if v_recent_messages >= 10 then raise exception 'MESSAGE_RATE_LIMITED'; end if;

  perform set_config('safetag.internal_system','1',true);
  return query
  insert into public.messages(scan_id,sender_id,content)
  values(v_scan_id,null,v_message)
  returning public.messages.id,'finder'::text,public.messages.content,public.messages.created_at;
end;
$function$;

revoke all on function public.block_owner_scan_conversation(uuid) from public,anon,authenticated;
revoke all on function public.get_public_conversation_status(uuid,uuid) from public;
revoke all on function public.submit_conversation_report(uuid,text) from public,anon,authenticated;
revoke all on function public.admin_block_scan_conversation(uuid,text) from public,anon,authenticated;
revoke all on function public.admin_unblock_scan_conversation(uuid) from public,anon,authenticated;
revoke all on function public.admin_list_reports(text,text,integer,integer) from public,anon,authenticated;
revoke all on function public.send_finder_message(uuid,uuid,text) from public;

grant execute on function public.block_owner_scan_conversation(uuid) to authenticated;
grant execute on function public.get_public_conversation_status(uuid,uuid) to anon,authenticated;
grant execute on function public.submit_conversation_report(uuid,text) to authenticated;
grant execute on function public.admin_block_scan_conversation(uuid,text) to authenticated;
grant execute on function public.admin_unblock_scan_conversation(uuid) to authenticated;
grant execute on function public.admin_list_reports(text,text,integer,integer) to authenticated;
grant execute on function public.send_finder_message(uuid,uuid,text) to anon,authenticated;

-- Keep legal text aligned with the actual report/block moderation features.
do $legal$
declare
  v_count integer;
begin
  update public.legal_documents
     set version='v1.4',
         effective_date='2026-12-08',
         updated_at=now(),
         content=case when version='v1.3' then replace(
           content,
           '7. 물품 반환 과정에서 이용자 사이에 발생하는 분쟁은 원칙적으로 당사자 사이에서 해결하여야 합니다.',
           '7. 물품 반환 과정에서 이용자 사이에 발생하는 분쟁은 원칙적으로 당사자 사이에서 해결하여야 합니다.' || E'\n8. 소유자는 원치 않는 대화를 차단할 수 있으며, 차단 후 해당 대화의 습득자는 새 메시지를 보낼 수 없습니다.' || E'\n9. 이용자는 대화 또는 메시지와 관련된 부적절한 행위를 신고할 수 있으며, 운영자는 신고를 검토하고 관련 법령과 운영 기준에 따라 필요한 조치를 할 수 있습니다.'
         ) else content end
   where document_type='terms' and version in ('v1.3','v1.4');
  get diagnostics v_count = row_count;
  if v_count <> 1 then raise exception 'Expected one current terms document; updated %',v_count; end if;

  update public.legal_documents
     set version='v1.06',
         effective_date='2026-12-08',
         updated_at=now(),
         content=case when version='v1.05' then replace(
           replace(
             content,
             '현재 메시지 기능은 비회원도 이용할 수 있으며, 비회원에게 이름이나 이메일 주소의 입력을 요구하지 않습니다.',
             '현재 메시지 기능은 비회원도 이용할 수 있으며, 비회원에게 이름이나 이메일 주소의 입력을 요구하지 않습니다.' || E'\n대화 신고가 접수된 경우 신고 사유, 신고한 회원 식별정보, 신고 대상 대화 식별정보 및 접수 시각을 신고 검토와 악용 방지 목적으로 처리할 수 있습니다. 대화 차단 상태와 차단 시각 및 사유도 메시지 보안과 분쟁 대응을 위해 처리할 수 있습니다.'
           ),
           '5. 메시지\n메시지 기능 제공, 분실물 반환 지원 및 서비스 운영에 필요한 기간 동안 보유합니다.',
           '5. 메시지 및 신고·차단 기록\n메시지는 분실물 반환 지원과 서비스 운영에 필요한 기간 동안 보유합니다. 신고·차단 기록은 신고 검토, 분쟁 대응, 악용 방지에 필요한 기간 동안 보유하며, 목적 달성 또는 관계 법령상 보존기간 종료 후 지체 없이 파기하거나 식별할 수 없도록 처리합니다.'
         ) else content end
   where document_type='privacy' and version in ('v1.05','v1.06');
  get diagnostics v_count = row_count;
  if v_count <> 1 then raise exception 'Expected one current privacy document; updated %',v_count; end if;
end;
$legal$;

commit;
