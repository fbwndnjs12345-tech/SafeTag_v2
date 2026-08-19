create or replace function public.delete_current_user_account()
returns void
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  current_user_id uuid := auth.uid();
begin
  if current_user_id is null then
    raise exception '로그인이 필요합니다.';
  end if;

  -- Remove the SafeTag profile first. Existing foreign keys clean up data
  -- owned by this user, while sender/scanned-by SET NULL references preserve
  -- data belonging to other users.
  delete from public.admins
  where user_id = current_user_id;

  delete from public.users
  where id = current_user_id;

  -- Delete the Auth identity last so auth.uid() remains available throughout
  -- the account cleanup operation.
  delete from auth.users
  where id = current_user_id;

  if not found then
    raise exception '계정을 찾을 수 없습니다.';
  end if;
end;
$$;
