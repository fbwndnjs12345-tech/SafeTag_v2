# SafeTag owner mobile app

## Product boundary

SafeTag has two distinct client experiences:

- **Owner app (iOS/Android):** authenticated item registration and management, QR management, owner conversations, activity and notification settings.
- **Finder web (mobile browser):** public QR landing and contact flow. It must remain usable without installing the app or creating an account.
- **Admin web:** remains a separate protected web experience.

The native app wraps the existing React/Vite owner experience with Capacitor. It shares the existing Supabase project and data model; it does not create a second user or item database.

## Compatibility invariants

1. Do not change `QR_BASE_URL`, QR token encoding, or the public scan routes as part of app packaging.
2. Existing QR labels must continue opening the public web origin, not a custom app scheme.
3. Finder routes (`/scan/:token` and the contact route) must not require owner authentication.
4. Owner routes continue to require Supabase authentication and server-side RLS/RPC authorization.
5. Do not embed Supabase service-role keys, APNs keys, FCM service-account JSON, or other server secrets in the app bundle.
6. Native push is not considered complete until APNs/FCM credentials, server delivery, permission prompts, token lifecycle, and real-device tests are configured.

## Build and local setup

From the repository root:

```sh
pnpm install --no-frozen-lockfile
pnpm --filter @workspace/safetag build
pnpm --filter @workspace/safetag exec cap add android
pnpm --filter @workspace/safetag exec cap add ios
pnpm --filter @workspace/safetag cap:sync
pnpm --filter @workspace/safetag cap:open:android
pnpm --filter @workspace/safetag cap:open:ios
```

The first install regenerates `pnpm-lock.yaml` for the new Capacitor packages. Commit the resulting lockfile before enabling frozen-lockfile CI.

Android builds require Android Studio and an Android SDK. iOS builds require macOS, Xcode, an Apple Developer account, and signing configuration. The iOS project cannot be built on Windows or Linux.

## Release gates

- [ ] Regenerate and commit the pnpm lockfile.
- [ ] Verify production `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` are supplied through build environment.
- [ ] Add Android and iOS native projects and configure app icons/splash assets.
- [ ] Test signup, login, logout, session restore, deep links and password reset on physical devices.
- [ ] Test item CRUD, image upload, QR generation and existing QR scans.
- [ ] Test owner/finder messaging in both directions and read state.
- [ ] Verify RLS, Storage policies, public RPC grants and SECURITY DEFINER search_path in the deployed Supabase project.
- [ ] Implement native push delivery separately; the existing browser Push API is not native push.
- [ ] Verify location permission is opt-in and explain how scan location is used and retained.
- [ ] Complete privacy policy, terms, account deletion and store review disclosures.
- [ ] Run Android and iOS release builds and store validation.

## Why finder QR stays web

A finder should be able to scan a label and contact the owner immediately. Requiring an app install, account, or store redirect would add friction and reduce recovery success. The QR URL therefore remains a stable public web URL even after the owner app is released.
