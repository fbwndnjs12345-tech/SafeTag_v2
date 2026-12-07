begin;
create or replace function private.enqueue_organization_return_task()
returns trigger language plpgsql security definer set search_path=''
as $$
declare v_title text;
begin
 select title into v_title from public.organization_lost_found_items where id=new.item_id;
 insert into public.organization_tasks(organization_id,item_id,location_id,task_type,title,description,priority,status,created_by)
 values(new.organization_id,new.item_id,new.location_id,'return_request','반환 요청 검토: '||coalesce(v_title,'물품'),
  'QR 반환 요청이 접수되었습니다. 반환 요청 화면에서 상세 내용을 확인하세요.','high','open',new.requester_id);
 return new;
end $$;
revoke all on function private.enqueue_organization_return_task() from public,anon,authenticated,service_role;

create or replace function private.organization_audit_trigger()
returns trigger language plpgsql security definer set search_path=''
as $$
declare v_org_id uuid;v_id uuid;v_action text;v_details jsonb;v_before jsonb;v_after jsonb;
begin
 if TG_OP='DELETE' then v_org_id:=OLD.organization_id;v_id:=OLD.id;v_details:=to_jsonb(OLD);
 elsif TG_OP='INSERT' then v_org_id:=NEW.organization_id;v_id:=NEW.id;v_details:=to_jsonb(NEW);
 else v_org_id:=NEW.organization_id;v_id:=NEW.id;v_before:=to_jsonb(OLD);v_after:=to_jsonb(NEW);end if;
 v_action:=lower(TG_TABLE_NAME)||'.'||lower(TG_OP);
 if TG_OP='UPDATE' then
  v_details:=jsonb_build_object('before',v_before-'reporter_contact'-'reporter_name'-'claimant_contact'-'claimant_name'-'token_hash'-'email'-'claim_message'-'review_note'-'handover_note',
    'after',v_after-'reporter_contact'-'reporter_name'-'claimant_contact'-'claimant_name'-'token_hash'-'email'-'claim_message'-'review_note'-'handover_note');
 else v_details:=v_details-'reporter_contact'-'reporter_name'-'claimant_contact'-'claimant_name'-'token_hash'-'email'-'claim_message'-'review_note'-'handover_note';end if;
 insert into public.organization_audit_logs(organization_id,actor_id,action,resource_type,resource_id,details)
 values(v_org_id,(select auth.uid()),v_action,TG_TABLE_NAME,v_id,jsonb_build_object('record',v_details));
 if TG_OP='DELETE' then return OLD;end if;return NEW;
end $$;
revoke all on function private.organization_audit_trigger() from public,anon,authenticated,service_role;
commit;