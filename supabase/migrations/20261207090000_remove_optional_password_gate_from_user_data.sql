create or replace function public.safetag_password_verified()
returns boolean
language sql
stable
set search_path = public
as $function$
  -- SafeTag does not require a second password challenge.
  -- Keep the helper for existing RLS policies, but authorize signed-in users
  -- based on their Supabase session only.
  select auth.uid() is not null;
$function$;
