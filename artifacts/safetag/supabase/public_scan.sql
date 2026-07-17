-- Public QR scan lookup
-- ---------------------------------------------------------------------------
-- Additive only. Does NOT alter any table, column, or existing RLS policy.
-- `items` RLS still only allows owners (`auth.uid() = user_id`) to SELECT
-- their own rows — that stays exactly as-is.
--
-- The public /scan/:qrToken page needs an unauthenticated (anon) visitor to
-- look up a single item by its qr_token. Instead of loosening RLS on the
-- table, we expose a single SECURITY DEFINER RPC function that:
--   * only ever returns rows where qr_active = true
--   * only ever returns a fixed, safe set of columns (no user_id, no owner
--     info, no qr_token itself, no auth data)
-- Run this once in the Supabase SQL Editor. Safe to re-run (idempotent).
-- ---------------------------------------------------------------------------

create or replace function public.get_public_item_by_qr_token(p_qr_token uuid)
returns table (
  id uuid,
  name text,
  description text,
  category text,
  status text,
  image_url text
)
language sql
security definer
set search_path = public
stable
as $fn$
  select i.id, i.name, i.description, i.category, i.status, i.image_url
  from public.items i
  where i.qr_token = p_qr_token
    and i.qr_active = true;
$fn$;

-- Let anonymous (unauthenticated) and authenticated clients call the
-- function. It does not grant them any table privileges — SECURITY DEFINER
-- runs with the function owner's privileges, scoped exactly to the query
-- above.
revoke all on function public.get_public_item_by_qr_token(uuid) from public;
grant execute on function public.get_public_item_by_qr_token(uuid) to anon, authenticated;
