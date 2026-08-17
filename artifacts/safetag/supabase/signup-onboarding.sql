-- SafeTag signup completion and required consent tracking.
-- This migration preserves existing users as already onboarded and requires
-- the completion flow only for users created after the migration.

alter table public.users
  add column if not exists onboarding_completed boolean not null default false,
  add column if not exists terms_agreed_at timestamptz,
  add column if not exists privacy_agreed_at timestamptz,
  add column if not exists terms_version text,
  add column if not exists privacy_version text;

update public.users
set onboarding_completed = true
where onboarding_completed = false;

create or replace function public.complete_signup(
  p_terms_version text,
  p_privacy_version text
)
returns void
language plpgsql
security invoker
set search_path = public
as $$
declare
  current_user_id uuid := auth.uid();
begin
  if current_user_id is null then
    raise exception 'Authentication required';
  end if;

  if nullif(trim(p_terms_version), '') is null
     or nullif(trim(p_privacy_version), '') is null then
    raise exception 'Terms and privacy versions are required';
  end if;

  update public.users
  set onboarding_completed = true,
      terms_agreed_at = now(),
      privacy_agreed_at = now(),
      terms_version = trim(p_terms_version),
      privacy_version = trim(p_privacy_version),
      updated_at = now()
  where id = current_user_id;

  if not found then
    raise exception 'User profile does not exist';
  end if;
end;
$$;

revoke execute on function public.complete_signup(text, text) from public;
revoke execute on function public.complete_signup(text, text) from anon;
grant execute on function public.complete_signup(text, text) to authenticated;
