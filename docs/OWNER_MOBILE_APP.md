# SafeTag owner mobile app

## Product boundary

- **Owner app (iOS/Android):** authenticated item registration and management, QR management, owner conversations, activity and notification settings.
- **Finder web (mobile browser):** public QR landing and contact flow. It remains usable without installing the app or creating an account.
- **Admin web:** remains a separate protected web experience.

The native app wraps the existing React/Vite owner experience with Capacitor. It shares the existing Supabase project and data model; it does not create a second user or item database.

## Implemented in this branch

- Capacitor 7 runtime, iOS/Android platform packages, Browser, App lifecycle and Splash Screen plugins.
- Native Google/Kakao/Naver OAuth opens the provider flow in the system browser and returns through `safetag://auth/callback`.
- Native callback exchanges the Supabase PKCE code and restores the pending dashboard destination.
- Web OAuth callback behavior is preserved.
- Existing QR URLs, QR token encoding, and public scan routes are unchanged.

## Required dashboard configuration

Before native OAuth can work, add this exact redirect URL to the Supabase Auth URL allow list:

```
safetag://auth/callback
```

Keep the existing HTTPS callback URL(s) for the web app. Each OAuth provider must continue to redirect to the Supabase callback endpoint; Supabase then redirects to the allow-listed SafeTag callback URI.

## Native project setup

From the repository root, after the branch's dependency lockfile has been regenerated:

```sh
pnpm install --frozen-lockfile
pnpm --filter @workspace/safetag build
pnpm --filter @workspace/safetag exec cap add android
pnpm --filter @workspace/safetag exec cap add ios
pnpm --filter @workspace/safetag cap:sync
pnpm --filter @workspace/safetag cap:open:android
pnpm --filter @workspace/safetag cap:open:ios
```

Android builds require Android Studio and an Android SDK. iOS builds require macOS, Xcode, an Apple Developer account, and signing configuration. iOS cannot be built on Windows or Linux.

## Register the OAuth deep-link scheme

After generating native projects, register the `safetag` URL scheme. Capacitor's App plugin requires an OS-level URL handler; the TypeScript callback alone is not sufficient.

**Android** — add this intent filter inside the `MainActivity` activity in `android/app/src/main/AndroidManifest.xml`:

```xml
<intent-filter>
  <action android:name="android.intent.action.VIEW" />
  <category android:name="android.intent.category.DEFAULT" />
  <category android:name="android.intent.category.BROWSABLE" />
  <data android:scheme="safetag" android:host="auth" android:path="/callback" />
</intent-filter>
```

**iOS** — add this URL type inside the top-level `<dict>` in `ios/App/App/Info.plist`:

```xml
<key>CFBundleURLTypes</key>
<array>
  <dict>
    <key>CFBundleURLName</key>
    <string>kr.safetag.owner</string>
    <key>CFBundleURLSchemes</key>
    <array>
      <string>safetag</string>
    </array>
  </dict>
</array>
```

Keep the callback restricted to the exact `safetag://auth/callback` URL. Rebuild and test all three OAuth providers on physical devices after configuring the Supabase redirect allow list.

## Compatibility invariants

1. Do not change `QR_BASE_URL`, QR token encoding, or public scan routes as part of app packaging.
2. Existing QR labels continue opening the public web origin, not the app scheme.
3. Finder routes never require owner authentication or app installation.
4. Owner routes continue to require Supabase authentication and server-side RLS/RPC authorization.
5. Never embed Supabase service-role keys, APNs keys, FCM service-account JSON, or other server secrets in the app bundle.
6. Native push is not complete until APNs/FCM credentials, server delivery, permission prompts, token lifecycle, and real-device tests are configured.

## Release gates

- [ ] Regenerate and commit `pnpm-lock.yaml`.
- [ ] Add `safetag://auth/callback` to Supabase Auth redirect allow list.
- [ ] Generate Android/iOS native projects and configure app icons/splash assets.
- [ ] Test signup, email login, Google, Kakao, Naver, logout, session restore, deep links and password reset on physical devices.
- [ ] Test item CRUD, image upload, QR generation and existing QR scans.
- [ ] Test owner/finder messaging in both directions and read state.
- [ ] Verify deployed RLS, Storage policies, public RPC grants and SECURITY DEFINER search_path.
- [ ] Implement native push delivery separately; browser Push API is not native push.
- [ ] Verify location permission is opt-in and explain how scan location is used and retained.
- [ ] Complete privacy policy, terms, account deletion and store review disclosures.
- [ ] Run Android and iOS release builds and store validation.

## Why finder QR stays web

A finder should scan a label and contact the owner immediately. Requiring an app install, account, or store redirect adds friction and can reduce recovery success. QR URLs therefore remain stable public web URLs after the owner app is released.

## Generated native projects

A macOS GitHub Actions workflow generates both Capacitor platform projects and registers the `safetag://auth/callback` URL scheme in Android and iOS. It removes placeholder web bundles after scaffolding; run a real production web build followed by `cap sync` before building an installable app.

For a local release build, provide the real `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` environment variables before building:

```sh
pnpm --filter @workspace/safetag build
pnpm --filter @workspace/safetag cap:sync
pnpm --filter @workspace/safetag cap:doctor
```

The repository's preview build is not a signed mobile release. Android signing keys, iOS provisioning profiles, Firebase/APNs credentials, and store metadata must be configured separately.
