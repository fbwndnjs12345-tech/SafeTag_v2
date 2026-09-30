-- Storage policies for authenticated users call this security-definer helper.
-- A later hardening migration revoked EXECUTE from authenticated, which made
-- item image uploads fail with "permission denied for function is_service_feature_write_allowed".
-- Keep the function inaccessible to anon while allowing the authenticated
-- Storage policies to evaluate the feature gate.
grant execute on function public.is_service_feature_write_allowed(text, uuid) to authenticated;
