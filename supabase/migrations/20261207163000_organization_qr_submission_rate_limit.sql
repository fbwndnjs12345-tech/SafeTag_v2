begin;
create table if not exists private.organization_qr_submission_limits(
 qr_token uuid not null,
 window_start timestamptz not null,
 submissions integer not null default 0,
 primary key(qr_token,window_start)
);
revoke all on table private.organization_qr_submission_limits from public,anon,authenticated,service_role;

create or replace function private.check_organization_qr_submission_limit(p_token uuid,p_max integer default 12)
returns void language plpgsql security definer set search_path=''
as $$
declare v_window timestamptz:=to_timestamp(floor(extract(epoch from now())/600)*600);v_count integer;
begin
 delete from private.organization_qr_submission_limits where window_start<now()-interval '1 day';
 insert into private.organization_qr_submission_limits(qr_token,window_start,submissions)
 values(p_token,v_window,1)
 on conflict(qr_token,window_start) do update
 set submissions=private.organization_qr_submission_limits.submissions+1
 where private.organization_qr_submission_limits.submissions<p_max
 returning submissions into v_count;
 if v_count is null then raise exception 'QR_SUBMISSION_RATE_LIMITED';end if;
end $$;
revoke all on function private.check_organization_qr_submission_limit(uuid,integer) from public,anon,authenticated,service_role;

create or replace function private.organization_submit_found_item(p_token uuid,p_title text,p_description text,p_category text,p_reporter_name text,p_reporter_contact text)
returns uuid language plpgsql security definer set search_path=''
as $$
declare v_qr public.organization_qr_codes%rowtype;v_org public.organizations%rowtype;v_location public.organization_locations%rowtype;v_item_id uuid;
begin
 if p_title is null or length(btrim(p_title))<2 or length(btrim(p_title))>120 then raise exception 'INVALID_ITEM_TITLE';end if;
 if p_reporter_name is null or length(btrim(p_reporter_name))<1 or length(btrim(p_reporter_name))>80 then raise exception 'INVALID_REPORTER_NAME';end if;
 if p_reporter_contact is null or length(btrim(p_reporter_contact))<4 or length(btrim(p_reporter_contact))>120 then raise exception 'INVALID_REPORTER_CONTACT';end if;
 select * into v_qr from public.organization_qr_codes where token=p_token and qr_type='location' and status='active';if not found then raise exception 'LOCATION_QR_NOT_FOUND';end if;
 perform private.check_organization_qr_submission_limit(p_token,12);
 select * into v_org from public.organizations where id=v_qr.organization_id and status='active';if not found then raise exception 'ORGANIZATION_NOT_AVAILABLE';end if;
 select * into v_location from public.organization_locations where id=v_qr.location_id and organization_id=v_qr.organization_id and is_active=true;if not found then raise exception 'LOCATION_NOT_FOUND';end if;
 insert into public.organization_lost_found_items(organization_id,location_id,record_type,title,description,category,status,storage_location,reporter_name,reporter_contact,found_at)
 values(v_qr.organization_id,v_location.id,'found',btrim(p_title),nullif(btrim(p_description),''),nullif(btrim(p_category),''),'found',v_location.name,btrim(p_reporter_name),btrim(p_reporter_contact),now())
 returning id into v_item_id;return v_item_id;
end $$;

create or replace function private.organization_submit_return_request(p_token uuid,p_claimant_name text,p_claimant_contact text,p_claim_message text)
returns uuid language plpgsql security definer set search_path=''
as $$
declare v_qr public.organization_qr_codes%rowtype;v_item public.organization_lost_found_items%rowtype;v_request_id uuid;
begin
 if p_claimant_name is null or length(btrim(p_claimant_name))<1 or length(btrim(p_claimant_name))>80 then raise exception 'INVALID_CLAIMANT_NAME';end if;
 if p_claimant_contact is null or length(btrim(p_claimant_contact))<4 or length(btrim(p_claimant_contact))>120 then raise exception 'INVALID_CLAIMANT_CONTACT';end if;
 select * into v_qr from public.organization_qr_codes where token=p_token and qr_type='item' and status='active';if not found then raise exception 'ITEM_QR_NOT_FOUND';end if;
 perform private.check_organization_qr_submission_limit(p_token,12);
 select * into v_item from public.organization_lost_found_items where id=v_qr.item_id and organization_id=v_qr.organization_id;if not found then raise exception 'ITEM_NOT_FOUND';end if;
 if v_item.status in ('returned','donated','disposed','cancelled') then raise exception 'ITEM_NOT_CLAIMABLE';end if;
 insert into public.organization_return_requests(organization_id,item_id,location_id,requester_id,claimant_name,claimant_contact,claim_message)
 values(v_item.organization_id,v_item.id,v_item.location_id,auth.uid(),btrim(p_claimant_name),btrim(p_claimant_contact),nullif(btrim(p_claim_message),'')) returning id into v_request_id;
 update public.organization_lost_found_items set status='return_pending' where id=v_item.id and status not in ('returned','donated','disposed','cancelled');return v_request_id;
end $$;
commit;