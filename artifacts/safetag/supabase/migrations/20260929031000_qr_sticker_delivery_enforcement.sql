-- SafeTag QR sticker delivery enforcement
-- Applied to production as qr_sticker_delivery_enforcement.
create or replace function public.register_item_with_sticker(p_qr_token uuid,p_name text,p_description text,p_category text,p_color text,p_image_url text)
returns public.items language plpgsql security definer set search_path='' as $$
declare current_user_id uuid:=auth.uid(); current_count bigint; current_limit integer; result public.items; sticker public.qr_stickers;
begin
 if current_user_id is null then raise exception 'Not authenticated'; end if;
 if p_qr_token is null then raise exception 'QR_STICKER_REQUIRED'; end if;
 if not public.is_service_feature_write_allowed('item_create') then raise exception 'SERVICE_FEATURE_DISABLED:item_create'; end if;
 if not public.is_service_feature_write_allowed('qr_manage') then raise exception 'SERVICE_FEATURE_DISABLED:qr_manage'; end if;
 perform pg_advisory_xact_lock(hashtextextended(current_user_id::text,0));
 select item_limit into current_limit from public.users where id=current_user_id for update;
 if current_limit is null then raise exception 'User profile not found'; end if;
 select count(*) into current_count from public.items where user_id=current_user_id;
 if current_count >= current_limit then raise exception 'ITEM_LIMIT_REACHED:%', current_limit; end if;
 select * into sticker from public.qr_stickers where qr_token=p_qr_token for update;
 if sticker.id is null then raise exception 'QR_STICKER_NOT_FOUND'; end if;
 if sticker.status <> 'delivered' then raise exception 'QR_STICKER_NOT_DELIVERED'; end if;
 if sticker.user_id is distinct from current_user_id then raise exception 'QR_STICKER_NOT_ASSIGNED_TO_USER'; end if;
 insert into public.items (user_id,name,description,category,color,image_url,qr_token,qr_active,qr_design)
 values (current_user_id,p_name,nullif(p_description,''),p_category,nullif(p_color,''),p_image_url,p_qr_token,true,'basic') returning * into result;
 update public.qr_stickers set status='registered',item_id=result.id,registered_at=now() where id=sticker.id;
 return result;
end; $$;
revoke all on function public.register_item_with_sticker(uuid,text,text,text,text,text) from public,anon;
grant execute on function public.register_item_with_sticker(uuid,text,text,text,text,text) to authenticated;

create or replace function public.admin_assign_qr_sticker(p_id uuid,p_email text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare v_uid uuid:=auth.uid(); v_user_id uuid; v_row jsonb;
begin
 if not exists(select 1 from public.admin_permissions ap where ap.user_id=v_uid and ap.permission_key='qr.manage') and v_uid<>'35d265d9-12e6-497c-bf5d-4ef389a94bfb'::uuid then raise exception 'Not authorized'; end if;
 select u.id into v_user_id from public.users u where lower(trim(u.email))=lower(trim(p_email)) limit 1;
 if v_user_id is null then raise exception 'USER_NOT_FOUND'; end if;
 update public.qr_stickers set status='delivered',user_id=v_user_id,assigned_at=coalesce(assigned_at,now()),item_id=null,registered_at=null where id=p_id and status in ('available','reserved','delivered');
 if not found then raise exception 'QR_STICKER_NOT_ASSIGNABLE'; end if;
 select to_jsonb(x) into v_row from (select s.id,s.qr_token,s.status,s.item_id,s.user_id,s.created_at,s.assigned_at,s.registered_at,i.name item_name,u.email user_email,u.full_name user_name from public.qr_stickers s left join public.items i on i.id=s.item_id left join public.users u on u.id=s.user_id where s.id=p_id limit 1) x;
 return v_row;
end; $$;
revoke all on function public.admin_assign_qr_sticker(uuid,text) from public,anon,authenticated;
grant execute on function public.admin_assign_qr_sticker(uuid,text) to authenticated;

create or replace function public.admin_set_qr_sticker_status(p_id uuid,p_status text)
returns boolean language plpgsql security definer set search_path='' as $$
declare v_uid uuid:=auth.uid();
begin
 if not exists(select 1 from public.admin_permissions ap where ap.user_id=v_uid and ap.permission_key='qr.manage') and v_uid<>'35d265d9-12e6-497c-bf5d-4ef389a94bfb'::uuid then raise exception 'Not authorized'; end if;
 if p_status not in ('available','reserved','retired') then raise exception 'USE_ASSIGN_FOR_DELIVERY'; end if;
 update public.qr_stickers set status=p_status,user_id=null,item_id=null,assigned_at=null,registered_at=null where id=p_id and status <> 'registered';
 return found;
end; $$;
revoke all on function public.admin_set_qr_sticker_status(uuid,text) from public,anon,authenticated;
grant execute on function public.admin_set_qr_sticker_status(uuid,text) to authenticated;