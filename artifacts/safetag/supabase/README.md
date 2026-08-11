# Supabase setup for SafeTag

This app talks to Supabase directly from the browser via `@supabase/supabase-js`
(see `src/lib/supabase.ts`). There is no custom backend involved in auth or
these tables — Supabase Auth + Postgres + RLS handle it.

## 1. Configure environment variables

Vite exposes `VITE_*` values to the client bundle at build time. For local
development, create `artifacts/safetag/.env.local` from `.env.example` and set:

- `VITE_SUPABASE_URL` — your project's URL (Settings → API → Project URL)
- `VITE_SUPABASE_ANON_KEY` — the **anon/public** key (Settings → API → Project API keys)

Never put the `service_role` key in this app — it must never reach the browser.

## 2. Apply the database schema

Run `schema.sql` once in your Supabase project's SQL Editor (safe to re-run —
it's additive/idempotent). It creates:

- `users` — profile row mirrored from `auth.users` on signup
- `items` — items a user has registered, including a secure `qr_token`
  (random UUID, regenerated on demand) and `qr_active` flag
- `scans` — QR scan events on an item
- `messages` — messages tied to a scan thread
- `notifications` — per-user notifications
- an `item-images` Storage bucket (public read, owner-only write) for item photos

All tables have Row Level Security enabled with policies scoping access to
the authenticated owner (see comments in `schema.sql` for details). Storage
writes are restricted to paths starting with the uploader's user id
(`{user_id}/...`), which the app's upload code enforces.

## 3. Enable Google sign-in

In the Supabase dashboard: Authentication → Providers → Google.

1. Create an OAuth client in Google Cloud Console.
2. Set the authorized redirect URI to the one Supabase shows on that page
   (`https://<project-ref>.supabase.co/auth/v1/callback`).
3. Paste the Google client ID/secret into Supabase and enable the provider.
4. Under Authentication → URL Configuration, add this app's origin
   (your Replit dev domain, and later your published domain) to the
   allowed redirect URLs list.

## 4. Enable the public QR scan page

Run `public_scan.sql` once in the SQL Editor (safe to re-run). It adds a
single `SECURITY DEFINER` RPC function, `get_public_item_by_qr_token`, and
grants `anon`/`authenticated` execute access to it. This does **not** change
any table, column, or existing RLS policy — `items` RLS still only allows
owners to `SELECT` their own rows directly. The function is how the
unauthenticated `/scan/:qrToken` page looks up an item: it only ever returns
the safe public fields (name, description, category, status, image) for a
currently-*active* QR token, and never the owner's id or any other private
data.

QR codes encode `{origin}/scan/{qr_token}` — the origin is resolved at
runtime from `window.location.origin` (or `VITE_APP_URL` if set), so it
automatically matches wherever the app is currently running/deployed.

## 5. Enable messaging

Run `messaging.sql` in the Supabase SQL Editor (safe to re-run). If an earlier
version of the messaging migration was already applied, run this updated file
again so the private finder conversation-token security model is installed. It
uses the existing `scans` and `messages` tables and adds only a
`scans.conversation_token` column plus messaging RPCs to provide:

- unauthenticated finder messages from `/scan/:qrToken/contact`
- private finder conversation history scoped to a server-generated,
  browser-persisted conversation token
- authenticated owner conversation lists and message history at
  `/dashboard/messages`
- authenticated owner replies limited to their own conversation

The messaging RPCs return only sender labels, message text, and timestamps.
They never return owner email addresses, user IDs, or authentication data.
Finder messages are accepted only for valid active QR tokens and a matching
private conversation token. The QR token alone cannot read or write
conversation history. Messages are trimmed and limited to 1,000 characters,
and the UI prevents empty or duplicate in-flight submissions.

## Not implemented yet (by design)

- Notification delivery (push/email)
- Editing an existing item (the "수정" menu item links to the register page
  but the form doesn't yet load/update an existing item)

These are tracked as follow-up work outside this task's scope.
