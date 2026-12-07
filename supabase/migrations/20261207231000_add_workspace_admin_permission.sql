begin;
alter table public.admin_permissions drop constraint if exists admin_permissions_key_check;
alter table public.admin_permissions add constraint admin_permissions_key_check check (
 permission_key in (
 'dashboard.view','organizations.view','users.view','users.manage','items.view','items.manage',
 'scans.view','scans.manage','messages.view','messages.manage','maintenance.view','maintenance.manage',
 'settings.view','settings.manage','admins.view','admins.add','admins.remove','admins.permissions','admins.final',
 'qr.view','qr.manage','orders.view','orders.manage','reports.view','reports.manage','audit.view'
 ));
insert into public.admin_permissions(user_id,permission_key)
select a.user_id,'organizations.view' from public.admins a
where a.user_id <> '35d265d9-12e6-497c-bf5d-4ef389a94bfb'::uuid on conflict do nothing;

create or replace function public.admin_set_permissions(p_user_id uuid,p_permissions text[])
returns boolean language plpgsql security definer volatile set search_path=''
as $func$
declare
 root_admin uuid := '35d265d9-12e6-497c-bf5d-4ef389a94bfb'::uuid;
 allowed text[] := array['dashboard.view','organizations.view','users.view','users.manage','items.view','items.manage','scans.view','scans.manage','messages.view','messages.manage','maintenance.view','maintenance.manage','settings.view','settings.manage','admins.view','admins.add','admins.remove','admins.permissions','admins.final','qr.view','qr.manage','orders.view','orders.manage','reports.view','reports.manage','audit.view'];
 permission_key text;
begin
 if (select auth.uid()) <> root_admin then raise exception 'Not authorized'; end if;
 if not exists(select 1 from public.admins where user_id=p_user_id) then raise exception 'Administrator not found'; end if;
 if p_user_id=root_admin then return true; end if;
 foreach permission_key in array coalesce(p_permissions,array[]::text[]) loop
  if not(permission_key=any(allowed)) then raise exception 'Invalid permission'; end if;
 end loop;
 p_permissions := array(
  select permission_key from unnest(coalesce(p_permissions,array[]::text[])) as x(permission_key)
  where permission_key=any(allowed)
  and (
   permission_key not in ('users.manage','items.manage','scans.manage','messages.manage','maintenance.manage','settings.manage','qr.manage','orders.manage','reports.manage','admins.add','admins.remove','admins.permissions','admins.final')
   or (permission_key='users.manage' and 'users.view'=any(coalesce(p_permissions,array[]::text[])))
   or (permission_key='items.manage' and 'items.view'=any(coalesce(p_permissions,array[]::text[])))
   or (permission_key='scans.manage' and 'scans.view'=any(coalesce(p_permissions,array[]::text[])))
   or (permission_key='messages.manage' and 'messages.view'=any(coalesce(p_permissions,array[]::text[])))
   or (permission_key='maintenance.manage' and 'maintenance.view'=any(coalesce(p_permissions,array[]::text[])))
   or (permission_key='settings.manage' and 'settings.view'=any(coalesce(p_permissions,array[]::text[])))
   or (permission_key in ('admins.add','admins.remove','admins.permissions','admins.final') and 'admins.view'=any(coalesce(p_permissions,array[]::text[])))
   or (permission_key='qr.manage' and 'qr.view'=any(coalesce(p_permissions,array[]::text[])))
   or (permission_key='orders.manage' and 'orders.view'=any(coalesce(p_permissions,array[]::text[])))
   or (permission_key='reports.manage' and 'reports.view'=any(coalesce(p_permissions,array[]::text[])))
  )
 );
 delete from public.admin_permissions where user_id=p_user_id;
 insert into public.admin_permissions(user_id,permission_key)
 select p_user_id,x.permission_key from unnest(coalesce(p_permissions,array[]::text[])) as x(permission_key) on conflict do nothing;
 return true;
end;
$func$;
revoke all on function public.admin_set_permissions(uuid,text[]) from public,anon;
grant execute on function public.admin_set_permissions(uuid,text[]) to authenticated;
commit;