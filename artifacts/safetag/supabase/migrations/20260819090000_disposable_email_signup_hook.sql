create schema if not exists private;

create table if not exists private.disposable_email_domains (
  domain text primary key,
  reason text,
  created_at timestamptz not null default now()
);

alter table private.disposable_email_domains enable row level security;
revoke all on private.disposable_email_domains from public, anon, authenticated;

insert into private.disposable_email_domains (domain, reason) values
  ('10minutemail.com', 'temporary email'),
  ('10minutemail.net', 'temporary email'),
  ('temp-mail.org', 'temporary email'),
  ('temp-mail.io', 'temporary email'),
  ('tempmail.com', 'temporary email'),
  ('tempmail.net', 'temporary email'),
  ('guerrillamail.com', 'temporary email'),
  ('guerrillamailblock.com', 'temporary email'),
  ('sharklasers.com', 'temporary email'),
  ('grr.la', 'temporary email'),
  ('mailinator.com', 'temporary email'),
  ('yopmail.com', 'temporary email'),
  ('getnada.com', 'temporary email'),
  ('1secmail.com', 'temporary email'),
  ('1secmail.net', 'temporary email'),
  ('1secmail.org', 'temporary email'),
  ('10mail.org', 'temporary email'),
  ('maildrop.cc', 'temporary email'),
  ('dispostable.com', 'temporary email'),
  ('emailondeck.com', 'temporary email'),
  ('fakemail.net', 'temporary email'),
  ('tempail.com', 'temporary email'),
  ('mohmal.com', 'temporary email'),
  ('throwawaymail.com', 'temporary email'),
  ('minuteinbox.com', 'temporary email')
on conflict (domain) do nothing;

create or replace function public.hook_restrict_disposable_email(event jsonb)
returns jsonb
language plpgsql
security definer
set search_path = private, public
as $$
declare
  email text;
  email_domain text;
begin
  email := lower(trim(event->'user'->>'email'));
  email_domain := lower(split_part(email, '@', 2));

  if email_domain = '' or position('@' in email) = 0 then
    return '{}'::jsonb;
  end if;

  if exists (
    select 1
    from private.disposable_email_domains d
    where d.domain = email_domain
  ) then
    return jsonb_build_object(
      'error', jsonb_build_object(
        'http_code', 403,
        'message', '임시 또는 일회용 이메일 주소는 사용할 수 없습니다. 일반 이메일 주소를 사용해주세요.'
      )
    );
  end if;

  return '{}'::jsonb;
end;
$$;

grant usage on schema private to supabase_auth_admin;
grant select on private.disposable_email_domains to supabase_auth_admin;
grant execute on function public.hook_restrict_disposable_email(jsonb) to supabase_auth_admin;
revoke execute on function public.hook_restrict_disposable_email(jsonb) from anon, authenticated, public;
