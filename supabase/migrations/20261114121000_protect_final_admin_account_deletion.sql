create or replace function public.delete_current_user_account()
returns void
language plpgsql
security definer
set search_path = public, auth
as $function$
declare
  current_user_id uuid := auth.uid();
begin
  if current_user_id is null then
    raise exception '로그인이 필요합니다.';
  end if;

  -- The only final administrator must transfer the role before deleting
  -- their account, otherwise the service would become unmanageable.
  if public.is_safetag_final_admin() then
    raise exception 'FINAL_ADMIN_CANNOT_DELETE_ACCOUNT';
  end if;

  delete from public.admins
  where user_id = current_user_id;

  delete from public.users
  where id = current_user_id;

  delete from auth.users
  where id = current_user_id;

  if not found then
    raise exception '계정을 찾을 수 없습니다.';
  end if;
end;
$function$;
