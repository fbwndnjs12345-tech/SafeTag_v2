-- SafeTag Admin authorization foundation.
-- DB-backed admin membership only. No user auth/UI changes.

create table if not exists public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.admins enable row level security;

-- Admin membership is intentionally not writable through the Data API.
revoke all on table public.admins from anon, authenticated;
grant select on table public.admins to authenticated;

drop policy if exists "Admins can view own membership" on public.admins;
create policy "Admins can view own membership"
  on public.admins
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

-- Authorization is based only on the current Supabase Auth user ID and the
-- admins membership table. It does not use email, localStorage, or a hardcoded ID.
create or replace function public.is_safetag_admin()
returns boolean
language sql
stable
set search_path = public
security invoker
as $function$
  select exists (
    select 1
    from public.admins
    where user_id = (select auth.uid())
  );
$function$;

revoke execute on function public.is_safetag_admin() from public, anon;
grant execute on function public.is_safetag_admin() to authenticated;

-- Preserve the currently verified Admin account when this migration is applied
-- to the existing SafeTag project. The email is used only to safely identify
-- the already-verified account during migration, never for authorization.
insert into public.admins (user_id)
select id
from auth.users
where id = '35d265d9-12e6-497c-bf5d-4ef389a94bfb'::uuid
  and email = 'fbwndnjs12345@gmail.com'
on conflict (user_id) do nothing;
