-- Run only after 20261125090000 and 20261125091000 have been applied in staging.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public' AND c.relname = 'account_deletion_cleanup_jobs'
      AND c.relrowsecurity
  ) THEN RAISE EXCEPTION 'FAIL: account deletion queue missing RLS'; END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public' AND c.relname = 'web_push_delivery_queue'
      AND c.relrowsecurity
  ) THEN RAISE EXCEPTION 'FAIL: web push queue missing RLS'; END IF;

  IF has_table_privilege('anon', 'public.account_deletion_cleanup_jobs', 'SELECT')
     OR has_table_privilege('authenticated', 'public.account_deletion_cleanup_jobs', 'SELECT')
     OR has_table_privilege('anon', 'public.web_push_delivery_queue', 'SELECT')
     OR has_table_privilege('authenticated', 'public.web_push_delivery_queue', 'SELECT') THEN
    RAISE EXCEPTION 'FAIL: queue table exposed to client roles';
  END IF;

  IF has_function_privilege('anon', 'public.delete_current_user_account()', 'EXECUTE')
     OR has_function_privilege('authenticated', 'public.delete_current_user_account()', 'EXECUTE')
     OR has_function_privilege('anon', 'public.delete_user_account(uuid)', 'EXECUTE')
     OR has_function_privilege('authenticated', 'public.delete_user_account(uuid)', 'EXECUTE') THEN
    RAISE EXCEPTION 'FAIL: account deletion RPC exposed to client roles';
  END IF;

  IF NOT has_function_privilege('service_role', 'public.delete_user_account(uuid)', 'EXECUTE') THEN
    RAISE EXCEPTION 'FAIL: service_role cannot invoke account deletion RPC';
  END IF;

  IF has_function_privilege('anon', 'public.claim_account_deletion_cleanup_jobs(integer)', 'EXECUTE')
     OR has_function_privilege('authenticated', 'public.claim_account_deletion_cleanup_jobs(integer)', 'EXECUTE')
     OR has_function_privilege('anon', 'public.claim_web_push_delivery_jobs(integer)', 'EXECUTE')
     OR has_function_privilege('authenticated', 'public.claim_web_push_delivery_jobs(integer)', 'EXECUTE') THEN
    RAISE EXCEPTION 'FAIL: queue claim RPC exposed to client roles';
  END IF;

  IF NOT has_function_privilege('service_role', 'public.claim_account_deletion_cleanup_jobs(integer)', 'EXECUTE')
     OR NOT has_function_privilege('service_role', 'public.claim_web_push_delivery_jobs(integer)', 'EXECUTE') THEN
    RAISE EXCEPTION 'FAIL: service_role cannot claim queue jobs';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'safetag-account-deletion-cleanup')
     OR NOT EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'safetag-web-push-delivery-worker') THEN
    RAISE EXCEPTION 'FAIL: queue worker cron job missing';
  END IF;

  RAISE NOTICE 'PASS: SafeTag durable queue security regression checks';
END $$;
