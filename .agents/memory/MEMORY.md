# Memory Index

- [SafeTag Supabase client-side auth](safetag-supabase-auth.md) — Vite artifact exposes Supabase URL/anon key to the browser via `vite.config.ts` `define`, not `VITE_`-prefixed secrets.
- [SafeTag private finder conversations](safetag-private-conversations.md) — QR tokens identify items only; finder message access requires a separate server-bound conversation credential.
- [SafeTag messaging schema boundary](safetag-messaging-schema.md) — messaging builds on existing `scans`/`messages` tables through additive SECURITY DEFINER RPCs and manual Supabase SQL.
