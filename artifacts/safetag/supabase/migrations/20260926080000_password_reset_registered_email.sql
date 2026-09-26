-- Password reset email lookup is intentionally callable only by the Edge Function's service role.
create or replace function public.lookup_auth_user_email(p_email text)
returns table(email text)
language sql
security definer
set search_path = ''
as $$
  select u.email
  from auth.users as u
  where lower(u.email) = lower(trim(p_email))
    and u.email is not null
  limit 1;
$$;

revoke all on function public.lookup_auth_user_email(text) from public;
revoke all on function public.lookup_auth_user_email(text) from anon;
revoke all on function public.lookup_auth_user_email(text) from authenticated;
grant execute on function public.lookup_auth_user_email(text) to service_role;
