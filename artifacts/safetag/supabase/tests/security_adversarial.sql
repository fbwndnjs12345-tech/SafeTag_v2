-- SafeTag production-safe security regression checks.
-- Run against a non-production database before extending tests that create data.
DO $$
BEGIN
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
    SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
    WHERE n.nspname='public' AND p.prosecdef
      AND (has_function_privilege('anon',p.oid,'EXECUTE') OR has_function_privilege('authenticated',p.oid,'EXECUTE'))
      AND (p.proconfig IS NULL OR NOT EXISTS (SELECT 1 FROM unnest(p.proconfig) cfg WHERE cfg LIKE 'search_path=%'))
  ) THEN RAISE EXCEPTION 'FAIL: exposed definer function without pinned search_path'; END IF;

  IF EXISTS (
    SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
    WHERE n.nspname='public' AND p.proname LIKE 'admin_%'
      AND p.prosecdef AND has_function_privilege('anon',p.oid,'EXECUTE')
  ) THEN RAISE EXCEPTION 'FAIL: anon can execute admin SECURITY DEFINER function'; END IF;

  IF EXISTS (
    SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
    WHERE n.nspname='public' AND c.relkind='r' AND NOT c.relrowsecurity
  ) THEN RAISE EXCEPTION 'FAIL: public table without RLS'; END IF;

  BEGIN
    PERFORM * FROM public.start_finder_conversation(NULL::uuid);
    RAISE EXCEPTION 'FAIL: null QR token accepted';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM = 'FAIL: null QR token accepted' THEN RAISE; END IF;
  END;
  BEGIN
    PERFORM public.send_finder_message(NULL::uuid, NULL::uuid, NULL::text);
    RAISE EXCEPTION 'FAIL: null finder message accepted';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM = 'FAIL: null finder message accepted' THEN RAISE; END IF;
  END;
  BEGIN
    PERFORM public.update_finder_scan_location(NULL::uuid, NULL::uuid, 91::double precision, 181::double precision, -1::double precision);
    RAISE EXCEPTION 'FAIL: invalid scan location accepted';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM = 'FAIL: invalid scan location accepted' THEN RAISE; END IF;
  END;
  RAISE NOTICE 'PASS: security regression checks';
END $$;
