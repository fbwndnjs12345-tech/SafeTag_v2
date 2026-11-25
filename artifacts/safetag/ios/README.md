# SafeTag iOS app

This is the generated Capacitor iOS project for the authenticated SafeTag owner app.

## Development

From the repository root on macOS with Xcode installed:

```sh
pnpm install --frozen-lockfile
pnpm --filter @workspace/safetag build
pnpm --filter @workspace/safetag cap:sync:ios
pnpm --filter @workspace/safetag cap:open:ios
```

Select an iPhone simulator or physical device in Xcode. Use the production Supabase URL and anon key as Vite build environment variables before syncing.

The `safetag://auth/callback` URL type is already registered in `App/App/Info.plist`.

Do not commit provisioning profiles, signing certificates, private keys, Firebase configuration secrets, or other credentials.
