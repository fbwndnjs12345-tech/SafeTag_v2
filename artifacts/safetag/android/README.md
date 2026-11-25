# SafeTag Android app

This is the generated Capacitor Android project for the authenticated SafeTag owner app.

## Development

From the repository root:

```sh
pnpm install --frozen-lockfile
pnpm --filter @workspace/safetag build
pnpm --filter @workspace/safetag cap:sync:android
pnpm --filter @workspace/safetag cap:open:android
```

Build and test with Android Studio on an emulator or physical Android device. Use the production Supabase URL and anon key as Vite build environment variables before syncing.

The `safetag://auth/callback` intent filter is already registered in `app/src/main/AndroidManifest.xml`.

Do not commit signing keystores, passwords, Firebase service-account files, or other secrets. Configure release signing through protected CI secrets.
