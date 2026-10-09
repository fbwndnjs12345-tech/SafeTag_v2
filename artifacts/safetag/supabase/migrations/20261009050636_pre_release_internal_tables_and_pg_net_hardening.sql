-- Defense in depth: internal tables are not directly exposed to browser roles.
DO $$
DECLARE
  t record;
BEGIN
  FOR t IN
    SELECT n.nspname AS schema_name, c.relname AS table_name
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE c.relkind = 'r'
      AND c.relrowsecurity = true
      AND n.nspname IN ('public', 'private')
      AND c.relname IN (
        'admin_audit_logs',
        'admin_permissions',
        'admin_reports',
        'disposable_email_domains',
        'edge_rate_limits',
        'maintenance_admin_access',
        'qr_order_stickers',
        'qr_orders',
        'qr_stickers',
        'service_feature_change_log',
        'service_feature_user_overrides'
      )
      AND NOT EXISTS (
        SELECT 1 FROM pg_policies p
        WHERE p.schemaname = n.nspname AND p.tablename = c.relname
      )
  LOOP
    EXECUTE format(
      'CREATE POLICY deny_direct_client_access ON %I.%I FOR ALL TO anon, authenticated USING (false) WITH CHECK (false)',
      t.schema_name, t.table_name
    );
  END LOOP;
END $$;

-- pg_net is only needed by trusted SECURITY DEFINER server-side routines.
-- Prevent direct browser-role use of its arbitrary outbound HTTP functions.
REVOKE USAGE ON SCHEMA net FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON ALL FUNCTIONS IN SCHEMA net FROM PUBLIC, anon, authenticated;

-- pg_net's installed extension version does not support ALTER EXTENSION SET SCHEMA.
