-- SafeTag pre-release security regression checks.
-- Run in the production database only for read-only privilege checks and invalid-input calls.
DO $$
DECLARE
  v_error text;
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public' AND c.relkind = 'r' AND NOT c.relrowsecurity
  ) THEN
    RAISE EXCEPTION 'FAIL: public table without RLS';
  END IF;

  IF has_function_privilege('anon', 'public.get_safetag_web_push_secret(text)', 'EXECUTE')
     OR has_function_privilege('authenticated', 'public.get_safetag_web_push_secret(text)', 'EXECUTE')
     OR NOT has_function_privilege('service_role', 'public.get_safetag_web_push_secret(text)', 'EXECUTE') THEN
    RAISE EXCEPTION 'FAIL: secret RPC grants';
  END IF;

  IF has_function_privilege('anon', 'public.get_web_push_delivery_context(uuid)', 'EXECUTE')
     OR has_function_privilege('authenticated', 'public.get_web_push_delivery_context(uuid)', 'EXECUTE')
     OR NOT has_function_privilege('service_role', 'public.get_web_push_delivery_context(uuid)', 'EXECUTE') THEN
    RAISE EXCEPTION 'FAIL: push context RPC grants';
  END IF;

  IF has_function_privilege('anon', 'public.dispatch_web_push_notification()', 'EXECUTE')
     OR has_function_privilege('authenticated', 'public.dispatch_web_push_notification()', 'EXECUTE') THEN
    RAISE EXCEPTION 'FAIL: trigger function grants';
  END IF;

  IF EXISTS (
    SELECT 1 FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.proname LIKE 'admin_%'
      AND p.prosecdef AND has_function_privilege('anon', p.oid, 'EXECUTE')
  ) THEN
    RAISE EXCEPTION 'FAIL: anon can execute admin SECURITY DEFINER function';
  END IF;

  IF EXISTS (
    SELECT 1 FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.prosecdef
      AND (has_function_privilege('anon', p.oid, 'EXECUTE')
        OR has_function_privilege('authenticated', p.oid, 'EXECUTE'))
      AND (p.proconfig IS NULL OR NOT EXISTS (
        SELECT 1 FROM unnest(p.proconfig) cfg WHERE cfg LIKE 'search_path=%'
      ))
  ) THEN
    RAISE EXCEPTION 'FAIL: exposed SECURITY DEFINER function without pinned search_path';
  END IF;

  -- Anonymous/no-session invocation must fail before any administrative mutation.
  BEGIN
    PERFORM public.admin_add_admin(NULL::uuid);
    RAISE EXCEPTION 'FAIL: admin function accepted missing authorization';
  EXCEPTION WHEN OTHERS THEN
    v_error := SQLERRM;
    IF v_error = 'FAIL: admin function accepted missing authorization' THEN
      RAISE;
    END IF;
    IF v_error NOT ILIKE '%Not authorized%' THEN
      RAISE EXCEPTION 'FAIL: unexpected admin guard error: %', v_error;
    END IF;
  END;

  -- Null QR/message payloads must be rejected and must not create records.
  BEGIN
    PERFORM * FROM public.start_finder_conversation(NULL::uuid);
    RAISE EXCEPTION 'FAIL: null QR token accepted';
  EXCEPTION WHEN OTHERS THEN
    v_error := SQLERRM;
    IF v_error = 'FAIL: null QR token accepted' THEN RAISE; END IF;
    IF v_error NOT ILIKE '%INVALID_QR_TOKEN%' AND v_error NOT ILIKE '%SERVICE_FEATURE_DISABLED%' THEN
      RAISE EXCEPTION 'FAIL: unexpected QR validation error: %', v_error;
    END IF;
  END;

  BEGIN
    PERFORM * FROM public.send_finder_message(NULL::uuid, NULL::uuid, NULL::text);
    RAISE EXCEPTION 'FAIL: null finder message accepted';
  EXCEPTION WHEN OTHERS THEN
    v_error := SQLERRM;
    IF v_error = 'FAIL: null finder message accepted' THEN RAISE; END IF;
    IF v_error NOT ILIKE '%INVALID_CONVERSATION%' AND v_error NOT ILIKE '%SERVICE_FEATURE_DISABLED%' THEN
      RAISE EXCEPTION 'FAIL: unexpected message validation error: %', v_error;
    END IF;
  END;

  RAISE NOTICE 'PASS: SafeTag security regression checks';
END $$;
