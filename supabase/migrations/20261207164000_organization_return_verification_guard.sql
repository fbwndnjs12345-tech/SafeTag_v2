begin;
create unique index if not exists organization_return_requests_one_open_per_item_idx
 on public.organization_return_requests(item_id) where status in ('pending','approved');

create or replace function private.organization_review_return_request(p_request_id uuid,p_decision text,p_note text default null)
returns void language plpgsql security definer set search_path=''
as $$
declare v_request public.organization_return_requests%rowtype;
begin
 if auth.uid() is null then raise exception 'AUTHENTICATION_REQUIRED';end if;
 select * into v_request from public.organization_return_requests where id=p_request_id for update;
 if not found then raise exception 'REQUEST_NOT_FOUND';end if;
 if not private.has_organization_role_at_location(v_request.organization_id,v_request.location_id,array['owner','admin','manager','staff']) then raise exception 'FORBIDDEN';end if;
 if v_request.status<>'pending' then raise exception 'REQUEST_ALREADY_REVIEWED';end if;
 if p_decision not in ('approved','rejected') then raise exception 'INVALID_DECISION';end if;
 if p_decision='approved' and length(btrim(coalesce(p_note,'')))<3 then raise exception 'VERIFICATION_NOTE_REQUIRED';end if;
 update public.organization_return_requests set status=p_decision,review_note=nullif(btrim(p_note),''),reviewed_by=auth.uid(),reviewed_at=now() where id=p_request_id;
 if p_decision='approved' then update public.organization_lost_found_items set status='owner_verification' where id=v_request.item_id;
 else update public.organization_lost_found_items set status='found' where id=v_request.item_id and status='return_pending';end if;
end $$;
create or replace function public.organization_review_return_request(p_request_id uuid,p_decision text,p_note text default null)
returns void language sql security invoker set search_path=''
as $$ select private.organization_review_return_request(p_request_id,p_decision,p_note); $$;
revoke all on function public.organization_review_return_request(uuid,text,text) from public,anon;
grant execute on function public.organization_review_return_request(uuid,text,text) to authenticated;

create or replace function private.organization_complete_handover(p_request_id uuid,p_note text default null)
returns void language plpgsql security definer set search_path=''
as $$
declare v_request public.organization_return_requests%rowtype;
begin
 if auth.uid() is null then raise exception 'AUTHENTICATION_REQUIRED';end if;
 select * into v_request from public.organization_return_requests where id=p_request_id for update;
 if not found then raise exception 'REQUEST_NOT_FOUND';end if;
 if not private.has_organization_role_at_location(v_request.organization_id,v_request.location_id,array['owner','admin','manager','staff']) then raise exception 'FORBIDDEN';end if;
 if v_request.status<>'approved' then raise exception 'REQUEST_NOT_APPROVED';end if;
 if length(btrim(coalesce(p_note,'')))<3 then raise exception 'HANDOVER_NOTE_REQUIRED';end if;
 update public.organization_return_requests set status='handed_over',handover_note=nullif(btrim(p_note),''),handed_over_by=auth.uid(),handed_over_at=now() where id=p_request_id;
 update public.organization_lost_found_items set status='returned',returned_at=now() where id=v_request.item_id;
end $$;
create or replace function public.organization_complete_handover(p_request_id uuid,p_note text default null)
returns void language sql security invoker set search_path=''
as $$ select private.organization_complete_handover(p_request_id,p_note); $$;
revoke all on function public.organization_complete_handover(uuid,text) from public,anon;
grant execute on function public.organization_complete_handover(uuid,text) to authenticated;
commit;