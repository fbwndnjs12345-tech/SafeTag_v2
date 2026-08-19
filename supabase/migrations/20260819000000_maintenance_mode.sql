-- SafeTag maintenance mode settings.
-- Reuses app_settings and protects writes with a dedicated security-definer RPC.

insert into public.app_settings (key, value)
values
  ('maintenance_mode', 'false'),
  ('maintenance_message', 'SafeTag 서비스 점검 중입니다.\n보다 안정적인 서비스 제공을 위해\n현재 시스템 점검을 진행하고 있습니다.\n잠시 후 다시 이용해 주세요.'),
  ('maintenance_expected_end_at', ''),
  ('maintenance_allow_qr', 'true')
on conflict (key) do nothing;

create or replace function public.get_maintenance_state()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  enabled boolean := false;
  message text := '';
  expected_end_at timestamptz := null;
  allow_qr boolean := true;
begin
  select coalesce(value, 'false')::boolean into enabled
  from public.app_settings where key = 'maintenance_mode';

  select coalesce(value, '') into message
  from public.app_settings where key = 'maintenance_message';

  select nullif(value, '')::timestamptz into expected_end_at
  from public.app_settings where key = 'maintenance_expected_end_at';

  select coalesce(value, 'true')::boolean into allow_qr
  from public.app_settings where key = 'maintenance_allow_qr';

  return jsonb_build_object(
    'enabled', coalesce(enabled, false),
    'message', coalesce(message, ''),
    'expected_end_at', expected_end_at,
    'allow_qr', coalesce(allow_qr, true)
  );
exception when others then
  return jsonb_build_object(
    'enabled', false,
    'message', '',
    'expected_end_at', null,
    'allow_qr', true
  );
end;
$$;

create or replace function public.admin_update_maintenance_settings(
  p_enabled boolean,
  p_message text,
  p_expected_end_at timestamptz default null,
  p_allow_qr boolean default true
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  normalized_message text := btrim(coalesce(p_message, ''));
  result jsonb;
begin
  if lower(coalesce(auth.jwt() ->> 'email', '')) <> 'fbwndnjs12345@gmail.com' then
    raise exception 'Not authorized';
  end if;

  if normalized_message = '' or length(normalized_message) > 5000 then
    raise exception 'Invalid maintenance message';
  end if;

  update public.app_settings set value = case when p_enabled then 'true' else 'false' end, updated_at = now(), updated_by = auth.uid() where key = 'maintenance_mode';
  update public.app_settings set value = normalized_message, updated_at = now(), updated_by = auth.uid() where key = 'maintenance_message';
  update public.app_settings set value = coalesce(p_expected_end_at::text, ''), updated_at = now(), updated_by = auth.uid() where key = 'maintenance_expected_end_at';
  update public.app_settings set value = case when coalesce(p_allow_qr, true) then 'true' else 'false' end, updated_at = now(), updated_by = auth.uid() where key = 'maintenance_allow_qr';

  select public.get_maintenance_state() into result;
  return result;
end;
$$;

revoke all on function public.get_maintenance_state() from public;
grant execute on function public.get_maintenance_state() to anon, authenticated;

revoke all on function public.admin_update_maintenance_settings(boolean, text, timestamptz, boolean) from public, anon, authenticated;
grant execute on function public.admin_update_maintenance_settings(boolean, text, timestamptz, boolean) to authenticated;
