create or replace function public.admin_add_admin(p_user_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_safetag_final_admin()
     and not public.admin_has_permission('admins.add') then
    raise exception 'Not authorized';
  end if;
  if p_user_id is null then
    raise exception 'User ID is required';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('safetag_admin_membership', 0));
  if not exists (select 1 from public.users where id = p_user_id) then
    raise exception 'User not found';
  end if;
  if exists (select 1 from public.admins where user_id = p_user_id) then
    raise exception 'Already an administrator';
  end if;
  insert into public.admins (user_id) values (p_user_id);
  return true;
end;
$$;

create or replace function public.admin_remove_admin(p_user_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  admin_count integer;
begin
  if not public.is_safetag_final_admin() then
    raise exception 'Not authorized';
  end if;
  if p_user_id is null then
    raise exception 'User ID is required';
  end if;
  if p_user_id = (select auth.uid()) then
    raise exception 'Administrators cannot remove their own membership';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('safetag_admin_membership', 0));
  if exists (
    select 1 from public.admins
    where user_id = p_user_id and is_final_admin = true
  ) then
    raise exception 'Demote a final administrator before removing membership';
  end if;
  select count(*) into admin_count from public.admins;
  if admin_count <= 1 then
    raise exception 'Cannot remove the last administrator';
  end if;
  if not exists (select 1 from public.admins where user_id = p_user_id) then
    raise exception 'Administrator not found';
  end if;
  delete from public.admins where user_id = p_user_id;
  return true;
end;
$$;
