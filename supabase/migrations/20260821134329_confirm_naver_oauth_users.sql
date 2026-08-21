create or replace function public.auto_confirm_naver_oauth_user()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog
as $$
begin
  if coalesce(new.raw_app_meta_data->>'provider', '') = 'custom:naver'
     and new.email is not null
     and new.email <> '' then
    new.email_confirmed_at := coalesce(new.email_confirmed_at, now());
    new.raw_user_meta_data := jsonb_set(
      coalesce(new.raw_user_meta_data, '{}'::jsonb),
      '{email_verified}',
      'true'::jsonb,
      true
    );
  end if;
  return new;
end;
$$;

revoke all on function public.auto_confirm_naver_oauth_user() from public;
grant execute on function public.auto_confirm_naver_oauth_user() to supabase_auth_admin;

drop trigger if exists before_insert_auto_confirm_naver on auth.users;
create trigger before_insert_auto_confirm_naver
before insert on auth.users
for each row
execute function public.auto_confirm_naver_oauth_user();

update auth.users
set
  email_confirmed_at = coalesce(email_confirmed_at, now()),
  raw_user_meta_data = jsonb_set(
    coalesce(raw_user_meta_data, '{}'::jsonb),
    '{email_verified}',
    'true'::jsonb,
    true
  )
where raw_app_meta_data->>'provider' = 'custom:naver'
  and email is not null
  and email <> ''
  and email_confirmed_at is null;
