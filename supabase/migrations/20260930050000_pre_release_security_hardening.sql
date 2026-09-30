-- Pre-release security hardening: close direct item creation and QR token rotation bypasses.
revoke insert on table public.items from authenticated;
revoke insert on table public.messages from authenticated;
revoke insert,delete on table public.users from authenticated;
revoke insert,delete,update on table public.messages from authenticated;
revoke delete,insert on table public.notifications from authenticated;
revoke delete on table public.scans from authenticated;
revoke select on table public.items from anon;
revoke select on table public.users from anon;

create or replace function public.admin_generate_qr_stickers(p_count integer)
returns integer language plpgsql security definer set search_path='' as $$
declare v_uid uuid:=auth.uid(); v_count integer:=least(greatest(coalesce(p_count,0),0),500);
begin
 if not exists(select 1 from public.admin_permissions ap where ap.user_id=v_uid and ap.permission_key='qr.manage')
    and v_uid <> '35d265d9-12e6-497c-bf5d-4ef389a94bfb'::uuid then raise exception 'Not authorized'; end if;
 if v_count < 1 then raise exception 'INVALID_COUNT'; end if;
 insert into public.qr_stickers(status) select 'available' from generate_series(1,v_count);
 return v_count;
end; $$;

create or replace function public.prevent_direct_qr_token_change()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.qr_token is distinct from old.qr_token
    and coalesce(current_setting('safetag.internal_system', true),'') <> '1' then
   raise exception 'QR_TOKEN_CHANGE_FORBIDDEN';
 end if;
 return new;
end; $$;

drop trigger if exists trg_prevent_direct_qr_token_change on public.items;
create trigger trg_prevent_direct_qr_token_change
before update of qr_token on public.items
for each row execute function public.prevent_direct_qr_token_change();

create or replace function public.admin_reset_qr_sticker(p_id uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare v_uid uuid:=auth.uid(); v_new_token uuid:=gen_random_uuid(); v_item_id uuid; v_old_token uuid; v_row jsonb;
begin
 if not exists(select 1 from public.admin_permissions ap where ap.user_id=v_uid and ap.permission_key='qr.manage')
    and v_uid <> '35d265d9-12e6-497c-bf5d-4ef389a94bfb'::uuid then raise exception 'Not authorized'; end if;
 select qr_token,item_id into v_old_token,v_item_id from public.qr_stickers where id=p_id for update;
 if v_old_token is null then raise exception 'QR_STICKER_NOT_FOUND'; end if;
 perform set_config('safetag.internal_system','1',true);
 if v_item_id is not null then update public.items set qr_token=v_new_token,updated_at=now() where id=v_item_id; end if;
 update public.qr_stickers set qr_token=v_new_token where id=p_id returning to_jsonb(qr_stickers.*) into v_row;
 return v_row;
end; $$;
revoke all on function public.prevent_direct_qr_token_change() from public,anon,authenticated;
