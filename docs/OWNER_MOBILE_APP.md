# SafeTag owner mobile app

## Product boundary

- **Owner app (iOS/Android):** authenticated item registration and management, QR management, owner conversations, activity and notification settings.
- **Finder web (mobile browser):** public QR landing and contact flow. It must remain usable without installing the app or creating an account.
- **Admin web:** remains a separate protected web experience.

The native app should wrap the existing React/Vite owner experience with Capacitor. It shares the existing Supabase project and data model; it must not create a second user or item database.

## Compatibility invariants

1. Do not change `QR_BASE_URL`, QR token encoding, or public scan routes as part of app packaging.
2. Existing QR labels must continue opening the public web origin, not a custom app scheme.
3. Finder routes must not require owner authentication.
4. Owner routes continue to require Supabase authentication and server-side RLS/RPC authorization.
5. Never embed Supabase service-role keys, APNs keys, FCM service-account JSON, or other server secrets in the app bundle.
6. Native push is not complete until APNs/FCM credentials, server delivery, permission prompts, token lifecycle, and real-device tests are configured.

## Capacitor setup

Capacitor dependencies are intentionally installed only after the lockfile can be regenerated in a real pnpm workspace. From the repository root:

```sh
pnpm --filter @workspace/safetag add @capacitor/core
pnpm --filter @workspace/safetag add -D @capacitor/cli @capacitor/android @capacitor/ios
pnpm install
pnpm --filter @workspace/safetag build
pnpm --filter @workspace/safetag exec cap add android
pnpm --filter @workspace/safetag exec cap add ios
pnpm --filter @workspace/safetag exec cap sync
pnpm --filter @workspace/safetag exec cap open android
pnpm --filter @workspace/safetag exec cap open ios
```

The commands above update and regenerate `pnpm-lock.yaml`; commit that lockfile with the Capacitor dependencies. Android builds require Android Studio and an Android SDK. iOS builds require macOS, Xcode, an Apple Developer account, and signing configuration. iOS cannot be built on Windows or Linux.

## Release gates

- [ ] Add Capacitor dependencies and commit the regenerated pnpm lockfile.
- [ ] Generate Android and iOS native projects and configure app icons/splash assets.
- [ ] Verify production `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` are supplied through build environment.
- [ ] Test signup, login, logout, session restore, deep links and password reset on physical devices.
- [ ] Test item CRUD, image upload, QR generation and existing QR scans.
- [ ] Test owner/finder messaging in both directions and read state.
- [ ] Verify deployed RLS, Storage policies, public RPC grants and SECURITY DEFINER search_path.
- [ ] Implement native push delivery separately; the existing browser Push API is not native push.
- [ ] Verify location permission is opt-in and explain how scan location is used and retained.
- [ ] Complete privacy policy, terms, account deletion and store review disclosures.
- [ ] Run Android and iOS release builds and store validation.

## Why finder QR stays web

A finder should scan a label and contact the owner immediately. Requiring an app install, account, or store redirect adds friction and can reduce recovery success. QR URLs therefore remain stable public web URLs after the owner app is released.
