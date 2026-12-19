# Notification merge proposal (not applied)

> Status: proposal only. No SQL in this document has been applied. Existing triggers, RLS policies, grants and RPC protections must remain in place unless an additive replacement is reviewed and approved. Operational database state is unverified.

## Current event path (source/migration evidence)

| Scenario | Source event | Notification rows | Push dispatches | Notes |
|---|---|---:|---:|---|
| Finder opens the QR landing page without starting a report | No `start_finder_conversation` call in the landing component | 0 | 0 | Landing lookup is read-only. |
| Finder taps a report action and `start_finder_conversation` inserts one scan row | `scans` INSERT → `notify_item_owner_of_scan()` | 1 scan row (if owner preference allows) | 1 webhook dispatch attempt | `notifications_web_push_dispatch` is AFTER INSERT. |
| Finder sends the first message | `messages` INSERT → `notify_item_owner_of_finder_message()` | 1 message row | 1 webhook dispatch attempt | Unique partial indexes prevent duplicate notification per scan_id/message_id respectively, not cross-type merge. |
| Finder shares/updates location | `scans` UPDATE and update of existing scan notification body | 0 additional rows | 0 additional INSERT dispatches | The function updates an existing `type='scan'` notification; it does not insert a new notification. |
| One finder report consisting of scan-start + first message + location update | Combined above | Normally 2 rows | Normally 2 webhook dispatch attempts | Preference settings, missing owner, notification insert exceptions, missing webhook secret, and network errors can reduce actual delivery. |

Evidence:
- `supabase/migrations/20260926030000_production_security_hardening.sql`: concurrency-safe per-item scan counter, 60 scans / minute, and scan-row insert in both RPC overloads.
- `supabase/migrations/20261001170000_scan_notification_preference.sql`: scan notification trigger and owner preference.
- `supabase/migrations/20261005143000_push_preferences_admin_scans.sql`: finder message notification trigger.
- `supabase/migrations/20261005120000_web_push_notifications.sql`: notifications AFTER INSERT webhook dispatch.
- `supabase/migrations/20261210164048_lock_recovered_item_conversations.sql`: location update modifies the existing scan notification body.
- `artifacts/safetag/src/pages/scan.tsx`, `artifacts/safetag/src/lib/messages.ts`: landing CTA starts/reuses a conversation; no passive landing-page scan write is intended.

A webhook dispatch is not the same as a delivered device push. The number of active subscriptions per owner and actual push delivery outcomes are **unverified**; do not infer a fixed device-push count.

## Proposed improvements

1. **A policy: notify only after finder report intent.** Keep passive QR page view read-only. Keep scan-row creation tied to the explicit report action / first message. Existing trigger semantics currently emit a `scan` notification on scan-row insert; because the RPC is now called by the explicit report action, this is a report-start event, not a passive page-view event. Rename presentation to “습득자 제보 알림”. If future callers invoke the RPC passively, revisit server semantics before deployment.
2. **Merge adjacent unread events within one conversation.** On finder message notification insert, find the same owner's unread notification for the same item + scan_id and update its body/count/updated_at rather than creating a second row. Preserve the original row id and read state. Do not merge across different scan_id values. Keep a bounded time window (proposal: 10 minutes) and increment an explicit event count only if an additive column is approved. Without a schema column, encode a human-readable summary in body and retain message_id uniqueness only if compatible with current constraints.
3. **Reduce scan abuse window.** Current code allows up to 60 new scan rows per item per minute with an advisory transaction lock. Consider an additive hourly counter/window in addition to the minute limit (proposal: 10/minute and 100/hour per item; tune from real telemetry before adoption). This is a proposal, not an operational recommendation until baseline traffic is measured.
4. **Request-header IP throttling feasibility.** PostgREST may expose request metadata through transaction-local settings such as `request.headers`; verify exact availability/version and trust boundary in the deployed Supabase/PostgREST stack. Never trust arbitrary client-supplied forwarded headers unless the trusted proxy chain is established. Prefer a server-controlled hashed IP bucket with short retention; avoid storing raw IPs. If unavailable, use an edge/API gateway rate limiter. This is **unverified**.
5. **Push fanout.** Keep push dispatch asynchronous and idempotent. Add observability for webhook attempts, per-subscription results, and stale subscription pruning without exposing secrets or raw endpoint values.

## Additive migration outline (not executable as-is)

- Add a nullable event-count / merge-key field only after checking existing notification consumers and indexes.
- Replace only the trigger function bodies with compatible `CREATE OR REPLACE FUNCTION` definitions; do not drop existing triggers or policies.
- For message events, update an unread notification for the same `user_id,item_id,scan_id,type='scan' OR 'message'` in a bounded window; otherwise insert a new message notification.
- Use transaction-scoped advisory locking on `scan_id` to avoid concurrent first-message races.
- Add an additive rate-limit table keyed by item + time bucket, with RLS disabled for client roles and function-only access; grant no client privileges.
- Do not relax existing function grants, SECURITY DEFINER search_path, RLS or table privileges.

## Rollback SQL (proposal only)

Rollback should restore the exact pre-change function definitions from the source migrations, not drop tables, triggers, or policies. The following is a safe placeholder pattern; replace the body with the full prior definition copied verbatim from the migration history before any deployment:

```sql
begin;
-- Restore prior function bodies from:
--   20261005143000_push_preferences_admin_scans.sql
--   20261001170000_scan_notification_preference.sql
-- Do not drop existing triggers or policies.
-- If an additive merge-count column/table was introduced, leave it in place
-- until dependent code is removed; optionally stop writing it via a later
-- additive migration.
commit;
```

This rollback is intentionally a documented procedure, not executable SQL, because the exact previous full function definitions must be copied and reviewed before an approved migration is authored.
