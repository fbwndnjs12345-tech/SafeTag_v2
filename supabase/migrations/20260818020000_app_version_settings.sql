-- Admin-managed application version setting.
-- Reuses the existing users table for the last modifier and keeps the setting minimal.

create table if not exists public.app_settings (
  key text primary key,
  value text not null,
  updated_at timestamptz not null default now(),
  updated_by uuid references public.users(id) on delete set null
);

alter table public.app_settings enable row level security;

drop policy if exists "Authenticated users can read app settings" on public.app_settings;
create policy "Authenticated users can read app settings"
  on public.app_settings
  for select
  to authenticated
  using (true);

insert into public.app_settings (key, value)
values ('app_version', '0.0.0')
on conflict (key) do nothing;

create or replace function public.admin_update_app_version(p_version text)
returns public.app_settings
language plpgsql
security definer
set search_path = ''
as $$
declare
  result public.app_settings;
  normalized text := btrim(p_version);
begin
  if not public.is_safetag_admin() then
    raise exception 'Not authorized';
  end if;

  if normalized = '' or length(normalized) > 32 then
    raise exception 'Invalid app version';
  end if;

  update public.app_settings
  set value = normalized,
      updated_at = now(),
      updated_by = auth.uid()
  where key = 'app_version'
  returning * into result;

  if result.key is null then
    raise exception 'App version setting not found';
  end if;

  return result;
end;
$$;

revoke all on function public.admin_update_app_version(text) from public, anon, authenticated;
grant execute on function public.admin_update_app_version(text) to authenticated;
