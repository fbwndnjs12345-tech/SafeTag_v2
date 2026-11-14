# SafeTag Owner Mobile App

Expo / React Native owner client. The QR finder journey remains on the existing public web app at `/scan/:qrToken`; this app is not used by finders.

## Local setup

1. Install workspace dependencies from the repository root with pnpm.
2. Copy `.env.example` to `.env` and set the existing Supabase project URL and public/publishable (or legacy anon) key.
3. Replace the example iOS bundle identifier and Android application ID in `app.json` with publisher-owned identifiers before store builds.
4. Run `pnpm --filter @workspace/safetag-mobile start`.
5. Use a development build on a physical device to validate camera access and QR scanning.

## Implemented in this branch

- Existing SafeTag email/password authentication with native session persistence.
- Owner dashboard and item inventory.
- Camera-based QR sticker scanning and sticker-bound item registration using the existing `get_public_qr_sticker_status`, `ensure_current_user_profile`, and `register_item_with_sticker` RPCs.
- Owner item status and QR activation controls, scoped to the signed-in user's item rows.
- Owner item detail editing for name, category, and description, with client-side validation and an owner-scoped update.
- Item photo selection and upload to the existing owner-scoped item-images bucket (JPEG/PNG/WebP, maximum 5 MiB).
- Native email signup, 8-digit OTP verification, required terms/privacy consent, password recovery request, account status/onboarding gate, and reauthenticated account deletion.
- Notification read/mark-all-read actions.
- Shared validation helpers and Node test-runner adversarial tests for signup inputs, item limits, message limits, and canonical QR origin parsing.
- Message inbox, conversation detail, reply, and read-state updates using existing owner RPCs.
- Notification history backed by the existing `notifications` table.
- Realtime refresh for message and notification lists, with periodic message refresh fallback.
- EAS development, preview, and production build profiles.

## Remaining before production

- Native push delivery is not enabled. The connected SafeTag database already has `push_subscriptions` for browser Web Push (`endpoint`, `p256dh`, `auth`); that schema is not an Expo/FCM/APNs device-token registry and must not be reused for native tokens. Native push still requires a separate device-token registry with RLS, a server-side sender with receipt/retry handling, an EAS project, APNs credentials, and FCM credentials. The live schema was inspected, but no native-push migration or sender has been deployed.
- Social login, native push delivery, and richer profile preferences remain unimplemented in the mobile client. Password reset is requested in-app, but the reset link currently completes on the existing SafeTag web route.
- The safetag-password Edge Function was updated to version 7. It supports the existing reset action and allows authenticated email accounts to verify their password before protected image writes. The mobile client refreshes its session after verification so the new app_metadata claims are present in the JWT. Account-level positive/negative tests are still required.
- The example application identifiers must be replaced and signing credentials configured by the publisher.
- The repository lockfile has not been regenerated because package installation was not run in this environment.
- Run typecheck, dependency install, iOS/Android device builds, auth integration tests, QR fallback tests, and push delivery tests before release.

## QR contract

Printed QR links must always open the public mobile web finder page, whether or not the owner app is installed. Never redirect finder QR URLs into the owner app.
