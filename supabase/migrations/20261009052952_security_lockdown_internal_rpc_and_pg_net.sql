-- Lock down internal web-push RPCs. Applied to production on 2026-10-09.
-- Keep this migration in the canonical repository migration directory.
REVOKE ALL ON FUNCTION public.get_safetag_web_push_secret(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_safetag_web_push_secret(text) TO service_role;

REVOKE ALL ON FUNCTION public.get_web_push_delivery_context(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_web_push_delivery_context(uuid) TO service_role;

REVOKE ALL ON FUNCTION public.dispatch_web_push_notification() FROM PUBLIC, anon, authenticated;
