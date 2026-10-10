-- Retire SafeTag's internal QR order/checkout flow.
-- Orders and payments are managed in Naver SmartStore; fulfillment instructions are sent by email.
-- Keep existing order tables for historical/audit purposes, but disable all application RPC entry points.
REVOKE ALL ON FUNCTION public.admin_create_qr_order(text, integer, text) FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.admin_get_qr_order(uuid) FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.admin_list_qr_orders(text, text, integer, integer) FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.admin_update_qr_order_status(uuid, text, text) FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.cancel_my_qr_order(uuid) FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.create_qr_order(integer, text, text, text, text, text) FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.get_qr_order_checkout(uuid) FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.get_qr_order_checkout_for_payment(uuid, uuid) FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.list_my_qr_orders() FROM PUBLIC, anon, authenticated, service_role;
