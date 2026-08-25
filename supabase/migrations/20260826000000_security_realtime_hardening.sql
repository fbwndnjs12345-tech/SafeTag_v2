-- SafeTag security + notification realtime hardening
--
-- 1. Prevent direct client INSERTs into scans/messages. Legitimate writes go
--    through the existing SECURITY DEFINER RPCs, which validate the QR or
--    conversation and apply Service Feature gates.
-- 2. Keep the existing RLS policies for reads/updates intact.
-- 3. Enable Realtime delivery for notifications so an already-open UI can
--    receive new notifications without a manual refresh.
--
-- This migration does not change existing data.

-- ---------------------------------------------------------------------------
-- scans: scan creation must go through start_finder_conversation() or another
-- trusted backend path. The existing INSERT RLS policy is intentionally kept
-- for compatibility/documentation, but table-level INSERT privilege is removed
-- from client roles so the policy cannot be used as a direct-write bypass.
-- ---------------------------------------------------------------------------
revoke insert on table public.scans from anon, authenticated;

-- The existing owner/read policies remain unchanged. Legitimate scan creation
-- uses SECURITY DEFINER functions owned by the database owner.

-- ---------------------------------------------------------------------------
-- messages: finder and owner messages must go through their existing RPCs.
-- This prevents a client from spoofing sender_id or attaching a message to a
-- conversation they do not participate in.
-- ---------------------------------------------------------------------------
revoke insert on table public.messages from anon, authenticated;

-- Keep SELECT/UPDATE privileges as currently configured by the existing RLS
-- policies and application behavior.

-- ---------------------------------------------------------------------------
-- Realtime notifications
-- Add notifications to the Supabase realtime publication if it is not already
-- present. The DO block is idempotent and works across existing projects.
-- ---------------------------------------------------------------------------
do $$
begin
  if exists (
    select 1
    from pg_publication
    where pubname = 'supabase_realtime'
  ) and not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'notifications'
  ) then
    alter publication supabase_realtime add table public.notifications;
  end if;
end;
$$;

-- Ensure clients can receive the row data required by the notification UI.
alter table public.notifications replica identity full;
