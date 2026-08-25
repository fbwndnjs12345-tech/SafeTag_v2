-- SafeTag 자체 비밀번호 인증 상태를 서버/RLS에서 검증하기 위한 보안 계층.
-- 비밀번호 자체는 Supabase Auth가 보관하며, 이 migration은 비밀번호를 저장하지 않는다.

create or replace function public.safetag_password_verified()
returns boolean
language sql
stable
as $$
  select
    coalesce((select auth.jwt() -> 'app_metadata' ->> 'safetag_password_configured') = 'true', false)
    and (select auth.jwt() -> 'app_metadata' ->> 'safetag_password_verified_session_id') = (select auth.jwt() ->> 'session_id')
    and coalesce(
      ((select auth.jwt() -> 'app_metadata' ->> 'safetag_password_verified_until')::bigint > extract(epoch from now())::bigint),
      false
    );
$$;

revoke execute on function public.safetag_password_verified() from public;
grant execute on function public.safetag_password_verified() to authenticated;

-- Allow this migration to be safely replayed after a managed production migration
-- has already provisioned the same policies.
drop policy if exists "SafeTag password required for items" on public.items;
drop policy if exists "SafeTag password required for scan reads" on public.scans;
drop policy if exists "SafeTag password required for message reads" on public.messages;
drop policy if exists "SafeTag password required for notifications" on public.notifications;
drop policy if exists "SafeTag password required for item image writes" on storage.objects;

-- 사용자의 실제 서비스 데이터는 SafeTag 자체 비밀번호 인증이 완료된
-- 현재 Auth 세션에서만 접근할 수 있도록 restrictive policy를 추가한다.

create policy "SafeTag password required for items"
  on public.items as restrictive
  for all
  to authenticated
  using ((select public.safetag_password_verified()))
  with check ((select public.safetag_password_verified()));

create policy "SafeTag password required for scan reads"
  on public.scans as restrictive
  for select
  to authenticated
  using ((select public.safetag_password_verified()));

create policy "SafeTag password required for message reads"
  on public.messages as restrictive
  for select
  to authenticated
  using ((select public.safetag_password_verified()));

create policy "SafeTag password required for notifications"
  on public.notifications as restrictive
  for all
  to authenticated
  using ((select public.safetag_password_verified()))
  with check ((select public.safetag_password_verified()));

-- Storage의 사용자 물품 이미지 변경도 동일하게 보호한다.
create policy "SafeTag password required for item image writes"
  on storage.objects as restrictive
  for all
  to authenticated
  using (
    bucket_id = 'item-images'
    and (select public.safetag_password_verified())
  )
  with check (
    bucket_id = 'item-images'
    and (select public.safetag_password_verified())
  );

comment on function public.safetag_password_verified() is
  'Returns true only when the current Supabase Auth JWT contains a server-issued SafeTag password verification claim for the current session and its TTL has not expired.';
