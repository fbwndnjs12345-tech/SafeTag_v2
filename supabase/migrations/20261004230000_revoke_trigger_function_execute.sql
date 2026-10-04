-- Remove direct API execution from trigger-only functions.
revoke execute on function public.set_updated_at() from public, anon, authenticated;
revoke execute on function public.set_recovered_at() from public, anon, authenticated;
revoke execute on function public.preserve_qr_design() from public, anon, authenticated;
revoke execute on function public.prevent_non_admin_account_status_change() from public, anon, authenticated;
