# SafeTag Owner Mobile App

Expo / React Native client for SafeTag owners. The QR finder experience remains on the existing public web app at `/scan/:qrToken`; this app is for owners only.

## Local setup

1. Install the repository workspace dependencies from the repository root with pnpm.
2. Copy `.env.example` to `.env` and set the same Supabase project URL and public/publishable (or legacy anon) key used by the web client.
3. Replace the example iOS bundle identifier and Android application ID in `app.json` with identifiers controlled by the publisher before store builds.
4. Run `pnpm --filter @workspace/safetag-mobile start`.
5. Use an Expo development build for native notification testing; Expo Go is not a production push test environment.

## Included in this first implementation slice

- Existing SafeTag Supabase email/password authentication and persisted native session.
- Owner home dashboard, owned item inventory, message inbox, conversation detail/reply, and notification history.
- Existing owner RPC contracts reused: `get_owner_message_conversations`, `get_owner_messages`, `send_owner_message`, `mark_owner_conversation_read`.
- Realtime inbox refresh with periodic refresh fallback.

## Explicitly not production-ready yet

- Native push delivery is not enabled. It requires an EAS project, APNs/FCM credentials, a device-token registry migration with RLS, and a server-side sender/receipt processor. Do not place provider secrets or a Supabase service-role key in this app.
- Item create/edit, QR assignment, image upload, account onboarding, social login, password recovery, and account deletion are not yet ported. Use the existing SafeTag web app for those operations until their native flows are implemented and tested.
- App Store / Play Store identifiers and signing credentials must be supplied by the publisher.
- A real device build, typecheck, auth integration test, and push delivery test must pass before release.

## QR contract

Printed QR links must continue to open the public mobile web finder page, even when this owner app is installed. Never redirect the finder QR route into the owner app.
