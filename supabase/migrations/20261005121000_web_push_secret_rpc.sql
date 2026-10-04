create or replace function public.get_safetag_web_push_secret(p_name text)
returns text language sql security definer
set search_path = vault, public, pg_catalog
as $$
  select decrypted_secret from vault.decrypted_secrets where name = p_name limit 1;
$$;
revoke all on function public.get_safetag_web_push_secret(text) from public, anon, authenticated;
grant execute on function public.get_safetag_web_push_secret(text) to service_role;
