-- Lock down internal RPCs that return secret material or another user's push endpoints.
REVOKE ALL ON FUNCTION public.get_safetag_web_push_secret(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_safetag_web_push_secret(text) TO service_role;

REVOKE ALL ON FUNCTION public.get_web_push_delivery_context(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_web_push_delivery_context(uuid) TO service_role;

-- Keep the server-side notification trigger as the sole trusted dispatcher.
REVOKE ALL ON FUNCTION public.dispatch_web_push_notification() FROM PUBLIC, anon, authenticated;

-- Note: pg_net's schema/function grants are owned by supabase_admin in hosted
-- Supabase and cannot be fully changed by the project SQL role. Keep this
-- finding open rather than reporting it as fixed.