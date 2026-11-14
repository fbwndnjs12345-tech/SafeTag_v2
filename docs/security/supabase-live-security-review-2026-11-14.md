# SafeTag Live Supabase Security Review

**Review date:** 2026-11-14  
**Project:** SafeTag staging/production-connected project inspected through the authorized Supabase connection  
**Scope:** Schema, selected RLS policies, Storage policies, Edge Function inventory, and Supabase Security/Performance/Health Advisors.  
**Important:** This is a point-in-time review, not a penetration-test certification. No destructive database changes were made as part of this review.

## Verified architecture facts

- Owner items are stored in public.items with user_id ownership, status, image_url, qr_token, and qr_active.
- Owner item SELECT/UPDATE/DELETE policies scope rows to auth.uid() = user_id, with UPDATE also enforcing the same ownership in WITH CHECK.
- Owner notifications are selected by user_id and updated under owner-scoped RLS.
- Messages use scan_id and sender_id; owner message access is additionally mediated by owner RPCs.
- item-images is a public-read Storage bucket with a 5 MiB file limit and JPEG/PNG/WebP MIME allowlist.
- Item image writes have additional checks for verified SafeTag password, user folder ownership, and item_create/item_update/item_delete feature permissions.
- Existing push_subscriptions is a browser Web Push registry (endpoint, p256dh, auth). It is not a native Expo token table.
- Existing Edge Functions include web-push, password-reset-request, safetag-password, and other service functions. No dedicated Expo/native push sender was found.
- Existing account deletion RPC is delete_current_user_account(); signup completion RPC is complete_signup(p_terms_version, p_privacy_version).
- safetag-password Edge Function is now deployed at version 7 with JWT verification enabled. It retains the reset action and now permits authenticated email identities to verify their current password for 30-minute session-bound protected writes; the mobile client refreshes the session before Storage mutation.

## Advisor findings (live)

### Security

1. **Leaked password protection is disabled — WARN.** Enable Supabase Auth leaked-password protection after checking the project's Auth configuration and signup policy. This is a worthwhile account-security control and should be verified in staging before production rollout.
2. **pg_net is installed in the public schema — WARN.** Plan a controlled extension move to a non-exposed schema, after checking dependencies and scheduled/webhook jobs. Do not move it blindly.
3. **SECURITY DEFINER RPC execution advisories — WARN.** Advisor reported 12 SECURITY DEFINER functions executable by anon and 81 executable by authenticated. This count is a broad linter signal, not proof that all listed functions are exploitable. Public QR finder functions must intentionally be callable without login; administrative functions must enforce explicit role/permission checks internally. Review every function's body, search_path, caller identity, argument validation, row scoping, grants, and intended audience. Do not bulk-revoke EXECUTE.
4. **Owner RLS baseline observed.** The inspected items and notifications policies include user ownership predicates. Negative tests are still required to prove no alternate RPC, view, trigger, or storage path bypasses them.

### Performance

- Advisor reported 15 unused-index informational findings. These are not release blockers by themselves. Do not drop indexes until workload, query plans, constraints, and production usage have been checked.

### Health

- Health Advisor returned no findings at the time of inspection.

## Confirmed mobile-specific risks and controls

| Area | Finding | Required control |
|---|---|---|
| QR parsing | Previous scanner accepted the last UUID-looking URL segment regardless of origin | Scanner now accepts raw UUID or HTTPS URL from configured EXPO_PUBLIC_APP_URL only, and requires /scan/{uuid} |
| Item mutation | Earlier status/QR updates did not verify that a row was actually updated | Helpers now verify owner-scoped row existence after update |
| Item editing | Client had no complete edit/photo flow | Name/category/description editing and image picker/upload have been added; real Storage policy test still required |
| Photo storage | Bucket is public-read by design | Never upload private metadata; owner folder path and Storage policies remain mandatory |
| Account lifecycle | Mobile client previously had no signup/onboarding route | Email signup, 8-digit OTP, mandatory legal consent, profile/onboarding gate, password reset request, and reauthenticated deletion are now wired to existing contracts |
| Push | Browser push schema cannot hold Expo token semantics | Keep web push intact; create a separate native token registry and sender with RLS, idempotency, receipt handling, retries, and token revocation |

## Actions required before production

- Enable and verify leaked-password protection in Auth settings.
- Review and disposition every SECURITY DEFINER advisory, starting with public QR and all admin_* RPCs.
- Review the pg_net extension move and webhook dependencies.
- Execute cross-account IDOR tests for items, messages, notifications, Storage, and all owner RPCs.
- Verify the native image upload path against item-images RLS and feature-control policies.
- Implement native push only after a separate schema migration and server-side sender are reviewed.
- Re-run Security, Performance, and Health Advisors after each database security change.
- Capture the final advisor output and test evidence in the release record.

## What was not done

- No bulk grant/revoke or function-security changes were applied.
- No production data was modified or deleted.
- No database migration was applied for native push.
- No live account creation, password reset, account deletion, or adversarial IDOR mutation was performed.
- No iOS/Android build or physical-device test was executed.


## Additional function-level inspection

- The 12 anon-executable SECURITY DEFINER functions were enumerated and their definitions inspected.
- Public QR item lookup returns only item ID/name/description/category/status/image URL and requires an active QR plus qr_scan/public_qr feature switches.
- Public conversation history requires both the QR token and the per-scan conversation token, and is capped at 200 messages.
- Finder message writes require QR + conversation tokens, active QR, feature switches, 1,000-character limit, and a 10-message/minute per-scan advisory-lock rate limit.
- Finder conversation creation checks active QR, feature switches, and caps scans at 60/minute per item under an advisory lock. Coordinates are range-checked; absent/invalid coordinates are stored as null.
- Finder location updates require the QR + conversation token, validate latitude/longitude ranges, and include a short update throttle.
- Public QR sticker status returns only the sticker status for the unguessable UUID token; it does not return owner information.
- Admin SECURITY DEFINER functions without a direct permission-check string were inspected: admin_get_my_permissions is restricted to auth.uid()'s own rows; wrapper functions delegate to final-admin-only inner functions. The QR order status RPC checks is_safetag_admin() and orders.manage before mutation.
- This is source-level inspection only. Negative execution tests for anonymous and low-privilege authenticated callers are still required.


## Critical issue found and fixed

The original safetag_password_verified() helper required SafeTag password verification for every identity, while the web auth flow treats email/password identities as already authenticated and only requires the extra SafeTag password for social identities. This caused an email-only account with an existing item to be hidden by the items SELECT RLS policy.

Migration 20261114111038_fix_email_item_access_and_owner_message_controls was applied and committed to the repository:
- Email-only identities (provider=email and no Google/Kakao/Naver provider) now pass the item-access verification helper using their authenticated Supabase email/password session.
- Social and mixed identities still require a matching, unexpired SafeTag password verification session.
- send_owner_message now enforces the messages service feature switch, checks authenticated owner identity, and limits each owner/conversation to 10 messages per minute under an advisory transaction lock.

### Transactional adversarial verification

- Email-only JWT simulation: helper true; RLS returned the owner's existing item (1 row).
- Social unverified: helper false; RLS returned 0 rows.
- Social verified with matching session ID and future expiry: helper true.
- Mixed email + Google identity without SafeTag verification: helper false.
- messages feature OFF: send_owner_message rejected with SERVICE_FEATURE_DISABLED:messages.
- 10 existing owner messages in one minute: next send rejected with MESSAGE_RATE_LIMITED.
- Synthetic foreign user replying to another user's conversation: rejected with UNAUTHORIZED_CONVERSATION.
- Write tests ran inside transactions and were rolled back; no persistent test rows were left behind.


## Final administrator and account deletion hardening

- Live project has one final administrator and three admin accounts. The existing account-deletion RPC previously deleted the caller's admin row without protecting the sole final-admin role.
- Migration 20261114111754_protect_final_admin_account_deletion was applied. delete_current_user_account() now rejects the final admin with FINAL_ADMIN_CANNOT_DELETE_ACCOUNT before any account/profile deletion.
- delete-account Edge Function v3 checks final-admin status before removing Storage objects, then cleans the user's avatars and item-images via the Storage API before calling the account-deletion RPC.
- The existing web account deletion helper now performs a final-admin preflight before its own storage cleanup.
- Transactional DB test with the actual final-admin identity returned FINAL_ADMIN_CANNOT_DELETE_ACCOUNT; the transaction was rolled back and the admin account remains unchanged.
- Full authenticated Edge Function storage cleanup test is still NOT RUN.


## Follow-up verification — 2026-11-14 20:36 KST

A fresh Advisor run and catalog-level inspection were performed after the earlier review:

- Security Advisor still reports 12 anon-executable and 81 authenticated-executable SECURITY DEFINER functions, plus the public-schema `pg_net` extension and disabled leaked-password protection.
- Health Advisor returned zero findings. Performance Advisor still reports 15 unused-index informational findings.
- The 12 anon-executable function definitions were checked directly in the live catalog. They implement the public QR/finder flow and maintenance/service-feature state. The QR item lookup requires an active QR and feature switches; conversation history requires both QR and conversation tokens and is capped at 200 rows; finder messaging validates both tokens, enforces the 1,000-character limit, and rate-limits to 10 messages/minute; conversation creation rate-limits to 60 scans/minute per item. Sticker status returns only status for the QR UUID.
- A catalog heuristic over the 81 authenticated-executable SECURITY DEFINER functions found 45 bodies containing `auth.uid()`, 27 containing an admin-permission helper, and 15 with neither pattern. This is a triage signal only: wrappers can delegate checks to guarded inner functions, so it is not evidence that those 15 are vulnerable. Source inspection of the no-direct-guard subset found several final-admin-only wrappers and QR public functions; the remaining functions still require caller-context and negative execution tests before any grant changes.
- No EXECUTE grants were changed. Removing authenticated access from QR RPCs without validating the logged-in QR scanning path could break legitimate scans; bulk revocation remains unsafe.
- The repository already contains a root `pnpm-lock.yaml`, but it does **not** contain an importer for `artifacts/safetag-mobile` or the mobile Expo dependencies. Therefore it is not a valid frozen lock for the new mobile workspace yet. The mobile CI currently uses `--no-frozen-lockfile` and must not be switched to frozen mode until the lock is regenerated and validated with pnpm 10.28.0.
- Auth leaked-password protection is a project Auth setting, not a database migration. It was not changed through this database connection; enable it in Supabase Auth settings and verify signup/password-reset behavior before marking it resolved.

### Current disposition

| Finding | Current disposition |
|---|---|
| Health Advisor | Clear at last check |
| Public QR SECURITY DEFINER functions | Intended public surface; guarded by QR/conversation tokens, feature checks, limits, and narrow return fields; negative caller tests still required |
| Authenticated SECURITY DEFINER functions | No bulk changes; finish function-by-function permission and IDOR review |
| Leaked-password protection | Open; requires Auth dashboard/configuration change and verification |
| `pg_net` in public | Open; dependency review required before extension move |
| 15 unused indexes | Informational; retain pending workload/query-plan evidence |
| Mobile lockfile | Open; root lockfile is stale relative to the mobile workspace |

