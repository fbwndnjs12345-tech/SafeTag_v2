-- Expose paid QR asset metadata in admin QR views.
begin;
create or replace function public.admin_get_qr_sticker(p_id uuid)
returns jsonb language plpgsql security definer set search_path='' stable as $$
declare v_uid uuid:=auth.uid(); v_row jsonb;
begin
 if not exists(select 1 from public.admin_permissions ap where ap.user_id=v_uid and ap.permission_key='qr.view') and v_uid<>'35d265d9-12e6-497c-bf5d-4ef389a94bfb'::uuid then raise exception 'Not authorized'; end if;
 select to_jsonb(x) into v_row from (select s.id,s.qr_token,s.status,s.product_type,s.item_id,s.user_id,s.created_at,s.assigned_at,s.registered_at,s.asset_email_sent_at,i.name item_name,u.email user_email,u.full_name user_name from public.qr_stickers s left join public.items i on i.id=s.item_id left join public.users u on u.id=s.user_id where s.id=p_id limit 1) x;
 return v_row;
end; $$;
revoke all on function public.admin_get_qr_sticker(uuid) from public,anon,authenticated;
grant execute on function public.admin_get_qr_sticker(uuid) to authenticated;

create or replace function public.admin_qr_stickers(p_page integer default 0,p_page_size integer default 25,p_search text default '',p_status text default '')
returns jsonb language plpgsql security definer set search_path='' stable as $$
declare v_uid uuid:=auth.uid(); v_offset integer:=greatest(coalesce(p_page,0),0)*least(greatest(coalesce(p_page_size,25),1),100); v_size integer:=least(greatest(coalesce(p_page_size,25),1),100); v_search text:=lower(trim(coalesce(p_search,''))); v_status text:=trim(coalesce(p_status,'')); v_total bigint; v_rows jsonb;
begin
 if not exists(select 1 from public.admin_permissions ap where ap.user_id=v_uid and ap.permission_key='qr.view') and v_uid<>'35d265d9-12e6-497c-bf5d-4ef389a94bfb'::uuid then raise exception 'Not authorized'; end if;
 select count(*) into v_total from public.qr_stickers s left join public.items i on i.id=s.item_id left join public.users u on u.id=s.user_id where (v_status='' or s.status=v_status) and (v_search='' or lower(s.qr_token::text) like '%'||v_search||'%' or lower(coalesce(i.name,'')) like '%'||v_search||'%' or lower(coalesce(u.email,'')) like '%'||v_search||'%');
 select coalesce(jsonb_agg(to_jsonb(x) order by x.created_at desc),'[]'::jsonb) into v_rows from (select s.id,s.qr_token,s.status,s.product_type,s.item_id,s.user_id,s.created_at,s.assigned_at,s.registered_at,s.asset_email_sent_at,i.name item_name,u.email user_email,u.full_name user_name from public.qr_stickers s left join public.items i on i.id=s.item_id left join public.users u on u.id=s.user_id where (v_status='' or s.status=v_status) and (v_search='' or lower(s.qr_token::text) like '%'||v_search||'%' or lower(coalesce(i.name,'')) like '%'||v_search||'%' or lower(coalesce(u.email,'')) like '%'||v_search||'%') order by s.created_at desc offset v_offset limit v_size) x;
 return jsonb_build_object('rows',v_rows,'total',v_total);
end; $$;
revoke all on function public.admin_qr_stickers(integer,integer,text,text) from public,anon,authenticated;
grant execute on function public.admin_qr_stickers(integer,integer,text,text) to authenticated;
commit;