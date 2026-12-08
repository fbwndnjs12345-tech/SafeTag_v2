begin;

-- Account creator/audit references should become anonymous rather than blocking
-- account deletion. The organization itself remains intact.
alter table public.organizations alter column created_by drop not null;
alter table public.organizations drop constraint if exists organizations_created_by_fkey;
alter table public.organizations
  add constraint organizations_created_by_fkey
  foreign key (created_by) references public.users(id) on delete set null;

alter table public.organization_invites alter column created_by drop not null;
alter table public.organization_invites drop constraint if exists organization_invites_created_by_fkey;
alter table public.organization_invites
  add constraint organization_invites_created_by_fkey
  foreign key (created_by) references public.users(id) on delete set null;

create or replace function public.can_delete_current_user_account()
returns boolean
language plpgsql
security definer
set search_path=''
as $function$
declare
  v_user_id uuid := (select auth.uid());
  v_auth_time bigint;
begin
  if v_user_id is null then raise exception 'AUTHENTICATION_REQUIRED'; end if;

  v_auth_time := nullif((select auth.jwt())->>'auth_time','')::bigint;
  if v_auth_time is null or extract(epoch from now())::bigint-v_auth_time>600 then
    raise exception 'RECENT_REAUTHENTICATION_REQUIRED';
  end if;

  if public.is_safetag_final_admin() then
    raise exception 'FINAL_ADMIN_CANNOT_DELETE_ACCOUNT';
  end if;

  if exists(
    select 1 from public.organization_members
    where user_id=v_user_id and role='owner'
  ) then
    raise exception 'ORGANIZATION_OWNERSHIP_TRANSFER_REQUIRED';
  end if;

  return true;
end;
$function$;

create or replace function public.delete_current_user_account()
returns void
language plpgsql
security definer
set search_path=''
as $function$
declare
  v_user_id uuid := (select auth.uid());
  v_deleted_auth_rows integer := 0;
begin
  if v_user_id is null then raise exception 'AUTHENTICATION_REQUIRED'; end if;

  -- Repeat all preflight checks in the destructive transaction so direct RPC
  -- callers cannot bypass the Edge Function's recent-authentication check.
  perform public.can_delete_current_user_account();

  update public.qr_orders
  set user_id=null,
      buyer_email='deleted+'||id::text||'@redacted.invalid',
      recipient_name=null,
      recipient_phone=null,
      postal_code=null,
      address=null,
      address_detail=null,
      payment_key=null,
      created_by=null,
      updated_at=now()
  where user_id=v_user_id;

  update public.admin_announcements
  set created_by=null
  where created_by=v_user_id;

  delete from public.admins where user_id=v_user_id;
  delete from public.users where id=v_user_id;
  delete from auth.users where id=v_user_id;
  get diagnostics v_deleted_auth_rows=row_count;

  if v_deleted_auth_rows=0 then raise exception 'ACCOUNT_NOT_FOUND'; end if;
end;
$function$;

revoke all on function public.can_delete_current_user_account() from public,anon;
grant execute on function public.can_delete_current_user_account() to authenticated;
revoke all on function public.delete_current_user_account() from public,anon;
grant execute on function public.delete_current_user_account() to authenticated;

-- Keep the account-deletion restriction visible in the current terms.
update public.legal_documents
set version='v1.5',
    effective_date='2026-12-08',
    updated_at=now(),
    content=replace(
      content,
      '4. 관계 법령에 따라 보존이 필요한 정보는 해당 법령에서 정한 기간 동안 보존할 수 있습니다.',
      '4. 관계 법령에 따라 보존이 필요한 정보는 해당 법령에서 정한 기간 동안 보존할 수 있습니다.'||E'\n5. 조직의 소유자 권한을 보유한 회원은 다른 활성 회원에게 조직 소유권을 이전하거나 운영자에게 이전 절차를 요청한 후 회원탈퇴를 신청해야 합니다. 소유권 이전이 완료되지 않은 조직은 보호를 위해 탈퇴 처리가 제한될 수 있습니다.'
    )
where document_type='terms' and version='v1.4';


create or replace function public.complete_signup(p_terms_version text,p_privacy_version text)
returns void
language plpgsql
security definer
set search_path=''
as $function$
declare
  v_user_id uuid := (select auth.uid());
  v_terms_version text;
  v_privacy_version text;
begin
  if v_user_id is null then raise exception 'AUTHENTICATION_REQUIRED'; end if;

  select version into v_terms_version
  from public.legal_documents where document_type='terms'
  order by updated_at desc limit 1;
  select version into v_privacy_version
  from public.legal_documents where document_type='privacy'
  order by updated_at desc limit 1;

  if v_terms_version is null or v_privacy_version is null
     or p_terms_version is distinct from v_terms_version
     or p_privacy_version is distinct from v_privacy_version then
    raise exception 'LEGAL_VERSION_OUTDATED';
  end if;

  perform set_config('safetag.internal_signup','1',true);
  update public.users
  set onboarding_completed=true,
      terms_agreed_at=now(),
      privacy_agreed_at=now(),
      terms_version=v_terms_version,
      privacy_version=v_privacy_version,
      updated_at=now()
  where id=v_user_id;
  if not found then raise exception 'USER_PROFILE_NOT_FOUND'; end if;
end;
$function$;

revoke all on function public.complete_signup(text,text) from public,anon;
grant execute on function public.complete_signup(text,text) to authenticated;

commit;
