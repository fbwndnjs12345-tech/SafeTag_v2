-- Cover foreign keys introduced by the operations center.
create index if not exists admin_audit_logs_actor_idx on public.admin_audit_logs(actor_id);
create index if not exists admin_reports_resolved_by_idx on public.admin_reports(resolved_by);
create index if not exists qr_orders_created_by_idx on public.qr_orders(created_by);
create index if not exists qr_stickers_user_id_idx on public.qr_stickers(user_id);