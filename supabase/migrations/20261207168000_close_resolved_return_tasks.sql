create or replace function private.complete_organization_return_tasks()
returns trigger language plpgsql security definer set search_path=''
as $$
begin
 if new.status in ('handed_over','rejected','cancelled') and old.status is distinct from new.status then
  update public.organization_tasks set status='done',completed_at=now()
   where organization_id=new.organization_id and item_id=new.item_id and task_type='return_request' and status<>'done';
 end if;
 return new;
end $$;
revoke all on function private.complete_organization_return_tasks() from public,anon,authenticated,service_role;