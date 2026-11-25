# SafeTag pre-release audit

Audit date: 2026-11-25
Target: `feat/owner-mobile-app` / PR #26
Supabase project: `qftghkiqjruurggtsduu` (active/healthy)
Status: **NOT STORE-READY**

## Verified in CI

- pnpm frozen install, TypeScript typecheck and Vite production build passed on the application-code commit.
- Capacitor Android sync and Android debug APK compilation passed.
- Capacitor iOS sync and iOS simulator compilation passed.
- Native OAuth callback URL registration exists in AndroidManifest.xml and iOS Info.plist.
- Vercel preview deployment is READY.
- Existing QR URL/token flow was not intentionally changed by the mobile wrapper.

These checks prove buildability, not real-device runtime correctness or store release readiness.

## Live Supabase inspection

Read-only inspection of the connected production Supabase project found:

- Project status: ACTIVE_HEALTHY, PostgreSQL 17.
- RLS is enabled on all 28 inspected public tables.
- Notifications table: 287 rows; web push subscriptions: 3 rows.
- Notification delivery trigger is installed on `public.notifications`.
- Scan, finder-message and support-reply notification triggers are installed.
- Edge Function `web-push` is ACTIVE (deployed version 7).
- Vault contains the names of both required web-push secrets: `safetag_web_push_webhook_secret` and `safetag_web_push_vapid_private`. Secret values were not read.
- Supabase health advisor returned no findings.
- Security advisor returned warnings: pg_net is installed in the public schema; 12 anon-executable and 81 authenticated-executable SECURITY DEFINER functions are detected; leaked-password protection is disabled. These are review items, not proof that every function is exploitable. Several inspected RPCs perform explicit ownership/admin/feature checks, but the complete function set still needs a manual authorization review before public release.
- Performance advisor reported 15 unused indexes (informational; do not drop without workload analysis).

## Notification system findings

### Existing web push

The existing browser push path is present: browser subscription registration, per-user subscription storage, notification insert trigger, Edge Function delivery, VAPID secret lookup, stale endpoint cleanup and per-event preferences.

### Native app push

Native FCM/APNs registration and delivery are **not implemented**. The Capacitor app deliberately disables the browser service worker in its native WebView. Therefore the current native app cannot be represented as having background push notifications. The current notification settings component is Web Push-specific.

To complete native push, add a native messaging provider/plugin, persist per-install device tokens with owner-scoped RLS, implement token refresh/unregister lifecycle, route notification events to FCM/APNs, configure Firebase Android/iOS app files and APNs credentials, and test foreground/background/terminated delivery on physical devices. No provider credentials or secrets should be embedded in the client.

## Release blockers

1. Add and verify `safetag://auth/callback` in Supabase Auth redirect allow-list; verify Google, Kakao and Naver provider callback configuration.
2. Native push delivery and native notification preferences.
3. Build signed Android AAB and iOS archive using production Supabase URL/public key; configure signing, provisioning and store accounts.
4. Replace generated Capacitor launcher/splash artwork with approved SafeTag assets.
5. Physical-device testing: fresh install, OAuth providers, email signup/login, password reset, logout, session restore, deep links, QR scan, finder-to-owner and owner-to-finder messaging, item CRUD, image upload, permissions, offline/network loss and push lifecycle.
6. End-to-end tests against a dedicated staging Supabase project. Do not run destructive test cases against production user data.
7. Complete authorization review for all SECURITY DEFINER RPCs and review Supabase Auth password protection setting.
8. Verify privacy policy, terms, account deletion, location permission/disclosure, data retention and store privacy forms.
9. Confirm production deployment, domain, monitoring, error reporting and rollback procedure.

## Test coverage gap

The current mobile workflows compile Android debug and iOS simulator targets but do not install/run the app on physical devices, execute UI end-to-end flows, validate real OAuth credentials, or deliver a push notification. A successful build must not be described as a passed functional test.

## Safe release decision

Keep PR #26 as Draft and do not merge or deploy the mobile app to production until the release blockers above are closed and the staging/device test evidence is recorded.
