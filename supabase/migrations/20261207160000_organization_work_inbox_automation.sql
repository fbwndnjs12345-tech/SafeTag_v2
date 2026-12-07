begin;
create or replace function private.enqueue_organization_item_task()
returns trigger language plpgsql security definer set search_path=''
as $$
begin
 insert into public.organization_tasks(organization_id,item_id,location_id,task_type,title,description,priority,status,created_by)
 values(new.organization_id,new.id,new.location_id,'new_report',
  case when new.record_type='lost' then '분실 신고 확인: ' else '습득물 확인: ' end||new.title,
  nullif(new.description,''),'normal','open',new.reporter_id);
 return new;
end $$;
revoke all on function private.enqueue_organization_item_task() from public,anon,authenticated,service_role;
drop trigger if exists organization_enqueue_item_task on public.organization_lost_found_items;
create trigger organization_enqueue_item_task after insert on public.organization_lost_found_items for each row execute function private.enqueue_organization_item_task();

create or replace function private.enqueue_organization_return_task()
returns trigger language plpgsql security definer set search_path=''
as $$
declare v_title text;
begin
 select title into v_title from public.organization_lost_found_items where id=new.item_id;
 insert into public.organization_tasks(organization_id,item_id,location_id,task_type,title,description,priority,status,created_by)
 values(new.organization_id,new.item_id,new.location_id,'return_request','반환 요청 검토: '||coalesce(v_title,'물품'),nullif(new.claim_message,''),'high','open',new.requester_id);
 return new;
end $$;
revoke all on function private.enqueue_organization_return_task() from public,anon,authenticated,service_role;
drop trigger if exists organization_enqueue_return_task on public.organization_return_requests;
create trigger organization_enqueue_return_task after insert on public.organization_return_requests for each row execute function private.enqueue_organization_return_task();

create or replace function private.complete_organization_return_tasks()
returns trigger language plpgsql security definer set search_path=''
as $$
begin
 if new.status='handed_over' and old.status is distinct from new.status then
  update public.organization_tasks set status='done',completed_at=now()
   where organization_id=new.organization_id and item_id=new.item_id and task_type='return_request' and status<>'done';
 end if;
 return new;
end $$;
revoke all on function private.complete_organization_return_tasks() from public,anon,authenticated,service_role;
drop trigger if exists organization_complete_return_tasks on public.organization_return_requests;
create trigger organization_complete_return_tasks after update of status on public.organization_return_requests for each row execute function private.complete_organization_return_tasks();
commit;