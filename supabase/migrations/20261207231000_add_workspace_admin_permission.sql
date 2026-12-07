begin;
alter table public.admin_permissions drop constraint if exists admin_permissions_key_check;
alter table public.admin_permissions add constraint admin_permissions_key_check check (
 permission_key in (
 'dashboard.view','organizations.view',
 'users.view','users.manage','items.view','items.manage',
 'scans.view','scans.manage','messages.view','messages.manage',
 'maintenance.view','maintenance.manage','settings.view','settings.manage',
 'admins.view','admins.add','admins.remove','admins.permissions','admins.final',
 'qr.view','qr.manage','orders.view','orders.manage','reports.view','reports.manage','audit.view'
 ));
insert into public.admin_permissions(user_id,permission_key)
select a.user_id,'organizations.view' from public.admins a
where a.user_id <> '35d265d9-12e6-497c-bf5d-4ef389a94bfb'::uuid
on conflict do nothing;
create or replace function public.admin_set_permissions(p_user_id uuid,p_permissions text[])
returns boolean language plpgsql security definer set search_path=''
as $$
declare root_admin uuid := '35d265d9-12e6-497c-bf5d-4ef389a94bfb'::uuid;
allowed text[] := array['dashboard.view','organizations.view','users.view','users.manage','items.view','items.manage','scans.view','scans.manage','messages.view','messages.manage','maintenance.view','maintenance.manage','settings.view','settings.manage','admins.view','admins.add','admins.remove','admins.permissions','admins.final','qr.view','qr.manage','orders.view','orders.manage','reports.view','reports.manage','audit.view'];
permission text;
begin
 if (select auth.uid()) <> root_admin then raise exception 'Not authorized'; end if;
 if not exists(select 1 from public.admins where user_id=p_user_id) then raise exception 'Administrator not found'; end if;
 if p_user_id=root_admin then return true; end if;
 foreach permission in array coalesce(p_permissions,array[]::text[]) loop
  if not(permission=any(allowed)) then raise exception 'Invalid permission'; end if;
 end loop;
 delete from public.admin_permissions where user_id=p_user_id;
 insert into public.admin_permissions(user_id,permission_key)
 select p_user_id,permission from unnest(coalesce(p_permissions,array[]::text[])) as permission on conflict do nothing;
 return true;
end;
$$;
revoke all on function public.admin_set_permissions(uuid,text[]) from public,anon;
grant execute on function public.admin_set_permissions(uuid,text[]) to authenticated;
commit;