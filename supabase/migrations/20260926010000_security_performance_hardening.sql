-- SafeTag security + performance hardening
-- Applied to the production Supabase project before this migration was committed.

-- Lock down trigger/internal SECURITY DEFINER functions that are not API endpoints.
revoke all on function public.guard_service_feature_writes() from public, anon, authenticated;
revoke all on function public.handle_new_user() from public, anon, authenticated;
revoke all on function public.notify_item_owner_of_finder_message() from public, anon, authenticated;
revoke all on function public.reject_disposable_auth_email() from public, anon, authenticated;
revoke all on function public.rls_auto_enable() from public, anon, authenticated;
revoke all on function public.is_disposable_email_domain(text) from public, anon, authenticated;

-- Pin search_path on helper functions.
alter function public.set_updated_at() set search_path = public;
alter function public.set_recovered_at() set search_path = public;
alter function public.preserve_qr_design() set search_path = public;
alter function public.safetag_password_verified() set search_path = public;

-- Remove duplicate administrator SELECT policies.
drop policy if exists "Admin can view all messages" on public.messages;
drop policy if exists "Admin can view all notifications" on public.notifications;
drop policy if exists "Admin can view all scans" on public.scans;
drop policy if exists "Admin can view all users" on public.users;

-- Make owner policies explicitly authenticated and cache auth.uid().
drop policy if exists "Users can delete own items" on public.items;
create policy "Users can delete own items" on public.items
  for delete to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users can update own items" on public.items;
create policy "Users can update own items" on public.items
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can insert own items" on public.items;
create policy "Users can insert own items" on public.items
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can view own items" on public.items;
create policy "Users can view own items" on public.items
  for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users can view own profile" on public.users;
create policy "Users can view own profile" on public.users
  for select to authenticated
  using ((select auth.uid()) = id);

drop policy if exists "Users can update own profile" on public.users;
create policy "Users can update own profile" on public.users
  for update to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

drop policy if exists "Users can view own notifications" on public.notifications;
create policy "Users can view own notifications" on public.notifications
  for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users can update own notifications" on public.notifications;
create policy "Users can update own notifications" on public.notifications
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Item owners can view scans" on public.scans;
create policy "Item owners can view scans" on public.scans
  for select to authenticated
  using (exists (
    select 1 from public.items
    where public.items.id = scans.item_id
      and public.items.user_id = (select auth.uid())
  ));

drop policy if exists "Item owners can update scan locations" on public.scans;
create policy "Item owners can update scan locations" on public.scans
  for update to authenticated
  using (exists (
    select 1 from public.items
    where public.items.id = scans.item_id
      and public.items.user_id = (select auth.uid())
  ))
  with check (exists (
    select 1 from public.items
    where public.items.id = scans.item_id
      and public.items.user_id = (select auth.uid())
  ));

drop policy if exists "Item owners can delete scans" on public.scans;
create policy "Item owners can delete scans" on public.scans
  for delete to authenticated
  using (exists (
    select 1 from public.items
    where public.items.id = scans.item_id
      and public.items.user_id = (select auth.uid())
  ));

drop policy if exists "Authenticated users can create scans" on public.scans;
create policy "Authenticated users can create scans" on public.scans
  for insert to authenticated
  with check (true);

-- Optimize message RLS auth lookup.
drop policy if exists "Thread participants can view messages" on public.messages;
create policy "Thread participants can view messages" on public.messages
  for select to public
  using (
    ((select auth.uid()) = sender_id)
    or exists (
      select 1
      from public.scans s
      join public.items i on i.id=s.item_id
      where s.id=messages.scan_id
        and i.user_id=(select auth.uid())
    )
  );

drop policy if exists "Sender can send messages" on public.messages;
create policy "Sender can send messages" on public.messages
  for insert to public
  with check ((select auth.uid()) = sender_id);

-- Foreign-key covering indexes.
create index if not exists idx_app_settings_updated_by on public.app_settings(updated_by);
create index if not exists idx_legal_documents_updated_by on public.legal_documents(updated_by);
create index if not exists idx_messages_sender_id on public.messages(sender_id);
create index if not exists idx_notifications_item_id on public.notifications(item_id);
create index if not exists idx_scans_scanned_by on public.scans(scanned_by);
create index if not exists idx_service_feature_user_overrides_updated_by on public.service_feature_user_overrides(updated_by);
create index if not exists idx_service_feature_user_overrides_user_id on public.service_feature_user_overrides(user_id);
create index if not exists idx_service_features_updated_by on public.service_features(updated_by);
