-- SafeTag language preference
-- Run once in the production Supabase SQL Editor.

alter table public.users
  add column if not exists language text not null default 'ko';

alter table public.users
  drop constraint if exists users_language_check;

alter table public.users
  add constraint users_language_check
  check (language in ('ko', 'en'));

update public.users
set language = 'ko'
where language is null or language not in ('ko', 'en');
