---
name: SafeTag messaging schema boundary
description: Messaging must build on the existing scans/messages relationship and be applied manually in Supabase.
---

SafeTag's existing messaging tables are `messages(scan_id, sender_id, content)` linked through `scans(item_id)`, rather than a direct `messages.item_id` design. New messaging access should use additive SECURITY DEFINER RPCs over that relationship.

**Why:** the app already ships this schema and its RLS policies; replacing it would risk existing data and unrelated functionality.

**How to apply:** keep database changes in a separate SQL file, validate locally with `anon`/`authenticated` role stubs when needed, and tell the user to run the SQL in the Supabase SQL Editor because the browser anon key cannot apply DDL.