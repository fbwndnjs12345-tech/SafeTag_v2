-- SafeTag production security/RLS hardening
-- Applied to production on 2026-09-26; kept in Git so schema history matches live state.

begin;

drop policy if exists "SafeTag password required for items" on public.items;
drop policy if exists "Admins can view all items" on public.items;
drop policy if exists "Shared users can view shared items" on public.items;
drop policy if exists "Users can view own items" on public.items;
create policy "Users can view accessible items"
  on public.items for select to authenticated
  using (
    (select safetag_password_verified())
    and (
      (select auth.uid()) = user_id
      or (select is_item_member(id, (select auth.uid())))
      or (select is_safetag_admin())
    )
  );

drop policy if exists "SafeTag password required for notifications" on public.notifications;
drop policy if exists "Admins can view all notifications" on public.notifications;
drop policy if exists "Users can view own notifications" on public.notifications;
create policy "Users can view accessible notifications"
  on public.notifications for select to authenticated
  using (
    (select safetag_password_verified())
    and (
      (select auth.uid()) = user_id
      or (select is_safetag_admin())
    )
  );

drop policy if exists "Admins can view all scans" on public.scans;
drop policy if exists "Item owners can view scans" on public.scans;
drop policy if exists "SafeTag password required for scan reads" on public.scans;
create policy "Users can view accessible scans"
  on public.scans for select to authenticated
  using (
    (select safetag_password_verified())
    and (
      exists (
        select 1 from public.items i
        where i.id = scans.item_id
          and i.user_id = (select auth.uid())
      )
      or (select is_safetag_admin())
    )
  );

drop policy if exists "Authenticated users can create scans" on public.scans;

drop policy if exists "Admins can view all messages" on public.messages;
drop policy if exists "SafeTag password required for message reads" on public.messages;
drop policy if exists "Thread participants can view messages" on public.messages;
create policy "Thread participants can view messages"
  on public.messages for select to public
  using (
    (select auth.uid()) = sender_id
    or exists (
      select 1
      from public.scans s
      join public.items i on i.id = s.item_id
      where s.id = messages.scan_id
        and i.user_id = (select auth.uid())
        and (
          (select auth.uid()) is not null
          and (
            (select safetag_password_verified())
            or (select is_safetag_admin())
          )
        )
    )
  );

drop policy if exists "Sender can send messages" on public.messages;
create policy "Sender can send messages"
  on public.messages for insert to public
  with check ((select auth.uid()) = sender_id);

drop policy if exists "Admins can view all users" on public.users;
drop policy if exists "Users can view own profile" on public.users;
create policy "Users can view accessible profiles"
  on public.users for select to authenticated
  using (
    (select auth.uid()) = id
    or (select is_safetag_admin())
  );

revoke all on function public.get_effective_service_feature(text,uuid) from anon, authenticated;
revoke all on function public.is_service_feature_write_allowed(text,uuid) from anon, authenticated;
revoke all on function public.protect_user_item_limit() from anon, authenticated;

revoke all on function public.guard_service_feature_writes() from anon, authenticated;
revoke all on function public.handle_new_user() from anon, authenticated;
revoke all on function public.notify_item_owner_of_finder_message() from anon, authenticated;
revoke all on function public.reject_disposable_auth_email() from anon, authenticated;
revoke all on function public.rls_auto_enable() from anon, authenticated;
revoke all on function public.is_disposable_email_domain(text) from anon, authenticated;

commit;
