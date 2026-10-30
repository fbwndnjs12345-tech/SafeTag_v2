-- Keep every user-configurable push preference in the server-side delivery context.
-- The Edge Function must never interpret a missing preference as an enabled setting.
create or replace function public.get_web_push_delivery_context(p_user_id uuid)
returns jsonb
language plpgsql
security definer
set search_path=public,pg_catalog
as $$
declare
  v_prefs jsonb;
  v_subs jsonb;
begin
  select jsonb_build_object(
    'push_notifications_enabled', coalesce(push_notifications_enabled, true),
    'push_scan_notifications_enabled', coalesce(push_scan_notifications_enabled, true),
    'push_message_notifications_enabled', coalesce(push_message_notifications_enabled, true),
    'push_support_notifications_enabled', coalesce(push_support_notifications_enabled, true),
    'push_share_notifications_enabled', coalesce(push_share_notifications_enabled, true),
    'push_order_notifications_enabled', coalesce(push_order_notifications_enabled, true)
  )
  into v_prefs
  from public.users
  where id = p_user_id;

  if v_prefs is null then
    return null;
  end if;

  select coalesce(
    jsonb_agg(jsonb_build_object('id', id, 'endpoint', endpoint, 'p256dh', p256dh, 'auth', auth)),
    '[]'::jsonb
  )
  into v_subs
  from public.push_subscriptions
  where user_id = p_user_id;

  return jsonb_build_object('prefs', v_prefs, 'subscriptions', v_subs);
end;
$$;

revoke all on function public.get_web_push_delivery_context(uuid) from public, anon, authenticated;
grant execute on function public.get_web_push_delivery_context(uuid) to service_role;
