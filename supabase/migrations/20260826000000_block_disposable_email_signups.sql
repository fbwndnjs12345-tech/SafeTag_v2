-- Prevent disposable/temporary email domains from creating SafeTag accounts.
-- The blocklist is server-enforced so direct Supabase Auth API calls cannot bypass it.

create table if not exists public.disposable_email_domains (
  domain text primary key,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

alter table public.disposable_email_domains enable row level security;
revoke all on table public.disposable_email_domains from anon, authenticated;

do $$
begin
  insert into public.disposable_email_domains (domain) values
    ('10minutemail.com'), ('10minutemail.net'), ('10minutemail.org'),
    ('10minutemail.co.uk'), ('20minutemail.com'), ('30minutemail.com'),
    ('1secmail.com'), ('1secmail.org'), ('1secmail.net'), ('5minutemail.com'),
    ('anonbox.net'), ('anonymbox.com'), ('emailondeck.com'), ('emailfake.com'),
    ('email-fake.com'), ('emailnator.com'), ('fakemail.net'), ('fakeinbox.com'),
    ('generator.email'), ('getnada.cc'), ('getairmail.com'), ('guerrillamail.com'),
    ('guerrillamail.net'), ('guerrillamail.org'), ('guerrillamailblock.com'),
    ('grr.la'), ('inboxbear.com'), ('mail-temp.com'), ('mail-temp.net'),
    ('mail.tm'), ('mail.gw'), ('mail7.io'), ('mailcatch.com'), ('mailcatcher.me'),
    ('maildrop.cc'), ('mailinater.com'), ('mailinator.com'), ('mailinator.net'),
    ('mailnesia.com'), ('mailnull.com'), ('mailpoof.com'), ('mailsac.com'),
    ('mailslurp.com'), ('mintemail.com'), ('mohmal.com'), ('my10minutemail.com'),
    ('mytemp.email'), ('mytrashmail.com'), ('nowmymail.com'), ('sharklasers.com'),
    ('spam4.me'), ('spamgourmet.com'), ('temp-mail.com'), ('temp-mail.io'),
    ('temp-mail.org'), ('tempail.com'), ('tempemail.co'), ('tempemail.com'),
    ('tempemail.net'), ('tempinbox.com'), ('tempmail.com'), ('tempmail.io'),
    ('tempmail.lol'), ('tempmail.net'), ('tempmail.ninja'), ('tempmail.plus'),
    ('tempmailo.com'), ('tempmailbox.com'), ('throwaway.email'),
    ('throwawaymail.com'), ('trash-mail.com'), ('trashmail.com'),
    ('trashmail.net'), ('yopmail.com'), ('yopmail.fr'), ('yopmail.net'),
    ('disposableemail.com'), ('disposablemail.com'), ('dispostable.com'),
    ('dropmail.me'), ('emailtemporario.com.br'), ('fakemailgenerator.com'),
    ('inboxkitten.com'), ('mailbox.in.ua'), ('mailforspam.com'),
    ('mailimate.com'), ('mailnesia.com'), ('mailseal.io'), ('moakt.com'),
    ('spamfree24.org'), ('temp-mail.one'), ('temp-mail.ru'), ('temp-mail.ws'),
    ('tempemailaddress.com'), ('temporarymail.com'), ('temporary-mail.net'),
    ('tmpmail.org'), ('tmpmail.net'), ('trashmail.ws'), ('wegwerfmail.de'),
    ('wegwerfmail.net'), ('emailisvalid.com'), ('emailtemporanea.net')
  on conflict (domain) do update set active = true;
end
$$;

create or replace function public.is_disposable_email_domain(input_email text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.disposable_email_domains d
    where d.active
      and lower(split_part(trim(input_email), '@', 2)) = lower(d.domain)
  );
$$;

revoke all on function public.is_disposable_email_domain(text) from public;
grant execute on function public.is_disposable_email_domain(text) to anon, authenticated;

create or replace function public.reject_disposable_auth_email()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.email is not null and public.is_disposable_email_domain(new.email) then
    raise exception using
      errcode = 'P0001',
      message = 'disposable_email_not_allowed';
  end if;
  return new;
end;
$$;

drop trigger if exists reject_disposable_auth_email on auth.users;
create trigger reject_disposable_auth_email
  before insert on auth.users
  for each row
  execute function public.reject_disposable_auth_email();

comment on table public.disposable_email_domains is
  'Server-enforced blocklist of disposable/temporary email domains used for SafeTag signup protection.';
