# SafeTag owner mobile app

## Product boundary

- **Owner app (iOS/Android):** authenticated item registration and management, QR management, owner conversations, activity and notification settings.
- **Finder web (mobile browser):** public QR landing and contact flow. It remains usable without installing the app or creating an account.
- **Admin web:** remains a separate protected web experience.

The native app wraps the existing React/Vite owner experience with Capacitor. It shares the existing Supabase project and data model; it does not create a second user or item database.

## Implemented in this branch

- Capacitor 7 runtime, dependencies and native Android/iOS project scaffolds.
- Android and iOS URL handlers for `safetag://auth/callback`.
- Native Google/Kakao/Naver OAuth opens the provider flow in the system browser and returns through the deep link.
- Native callback exchanges the Supabase PKCE code and restores the pending dashboard destination.
- Native cold start opens the owner dashboard for an existing session, or the login screen when signed out.
- Web OAuth callback behavior is preserved.
- Web Push service-worker registration is disabled inside the native WebView.
- Existing QR URLs, QR token encoding and public scan routes are unchanged.
- TypeScript validation and Vite production build pass in GitHub Actions.

## Required Supabase configuration

Before native OAuth can work, add this exact redirect URL to the Supabase Auth URL allow list:

```
safetag://auth/callback
```

Keep the existing HTTPS callback URL(s) for the web app. Each OAuth provider must continue to redirect to the Supabase callback endpoint; Supabase then redirects to the allow-listed SafeTag callback URI.

## Local build and sync

The Android and iOS native project directories are already generated and committed. Do not run `cap add` again unless you intentionally delete and recreate a platform project.

From the repository root, provide the actual public Supabase project URL and anon key, then build and sync the web assets into the native projects:

```sh
pnpm install --frozen-lockfile
pnpm --filter @workspace/safetag build
pnpm --filter @workspace/safetag cap:sync
pnpm --filter @workspace/safetag cap:doctor
pnpm --filter @workspace/safetag cap:open:android
pnpm --filter @workspace/safetag cap:open:ios
```

Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in the build environment before running the build. Never put a Supabase service-role key in the app.

Android builds require Android Studio and an Android SDK. iOS builds require macOS, Xcode, an Apple Developer account and signing configuration. iOS cannot be built on Windows or Linux.

## OAuth deep-link configuration

The committed native projects already contain the callback URL registration:

- Android: `android/app/src/main/AndroidManifest.xml`
- iOS: `ios/App/App/Info.plist`

The configuration script `scripts/configure-capacitor-deeplinks.py` is idempotent and can reapply the registration if native projects are regenerated. The callback handler accepts only the exact `safetag://auth/callback` host/path.

## Compatibility invariants

1. Do not change `QR_BASE_URL`, QR token encoding, or public scan routes as part of app packaging.
2. Existing QR labels continue opening the public web origin, not the app scheme.
3. Finder routes never require owner authentication or app installation.
4. Owner routes continue to require Supabase authentication and server-side RLS/RPC authorization.
5. Never embed Supabase service-role keys, APNs keys, FCM service-account JSON, or other server secrets in the app bundle.
6. Native push is not complete until APNs/FCM credentials, server delivery, permission prompts, token lifecycle and real-device tests are configured.

## Release gates

- [ ] Add `safetag://auth/callback` to the Supabase Auth redirect allow list.
- [ ] Replace default Capacitor app icons and splash assets with SafeTag production artwork.
- [ ] Build Android and iOS release binaries with production Supabase build variables.
- [ ] Test signup, email login, Google, Kakao, Naver, logout, session restore, deep links and password reset on physical devices.
- [ ] Test item CRUD, image upload, QR generation and existing QR scans.
- [ ] Test owner/finder messaging in both directions and read state.
- [ ] Verify deployed RLS, Storage policies, public RPC grants and SECURITY DEFINER search_path.
- [ ] Implement native push delivery separately; browser Push API is not native push.
- [ ] Verify location permission is opt-in and explain how scan location is used and retained.
- [ ] Complete privacy policy, terms, account deletion and store review disclosures.
- [ ] Complete store signing and validation.

## Why finder QR stays web

A finder should scan a label and contact the owner immediately. Requiring an app install, account, or store redirect adds friction and can reduce recovery success. QR URLs therefore remain stable public web URLs after the owner app is released.

## Native project generation

The macOS GitHub Actions workflow generates Android and iOS projects and registers the OAuth callback scheme. It removes placeholder web bundles after scaffolding. Always run a real web build followed by `cap sync` before building an installable app.

The repository preview is not a signed mobile release. Android signing keys, iOS provisioning profiles, Firebase/APNs credentials and store metadata must be configured separately.
