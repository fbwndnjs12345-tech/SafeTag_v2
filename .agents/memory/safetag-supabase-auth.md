---
name: SafeTag Supabase client-side auth
description: How Supabase URL/anon key reach the browser in the Vite-based SafeTag artifact, and the RLS/schema-application constraint.
---

`artifacts/safetag` is a frontend-only Vite/React app (migrated off Next.js). It uses Supabase directly from the browser for auth + data — no custom backend involved.

- Replit Secrets are named `SUPABASE_URL` / `SUPABASE_ANON_KEY` (no `VITE_` prefix, since they were requested as generic secrets). Vite only auto-exposes `VITE_`-prefixed env vars to `import.meta.env`, so `vite.config.ts` uses a `define` block to manually map them to `import.meta.env.VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` at build time.
  - **Why:** avoids renaming/duplicating secrets while still following the project's `@/lib/supabase.ts` convention of reading from `import.meta.env`.
  - **How to apply:** if new Supabase-derived env vars are needed client-side, add them to the same `define` block rather than expecting Vite to auto-detect unprefixed secret names.
- Database schema/RLS policies (`artifacts/safetag/supabase/schema.sql`) cannot be applied by the agent automatically — only the anon key is available (by design, to avoid ever holding a `service_role` key in app code). The user must run the SQL manually in the Supabase SQL Editor.
  - **Why:** anon key has no DDL privileges; requesting a service_role key would risk it leaking into client bundles.
  - **How to apply:** when adding/changing Supabase tables for this project, update `schema.sql` and tell the user to re-run it — don't assume it's already applied.
