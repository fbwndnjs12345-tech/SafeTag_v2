alter table public.users
  add column if not exists push_message_notifications_enabled boolean not null default true,
  add column if not exists push_support_notifications_enabled boolean not null default true;

create or replace function public.notify_item_owner_of_finder_message() returns trigger language plpgsql security definer set search_path=public,pg_catalog as $$
declare v_item_id uuid; v_owner_id uuid; v_item_name text;
begin
 if new.sender_id is not null then return new; end if;
 select i.id,i.user_id,i.name into v_item_id,v_owner_id,v_item_name from public.scans s join public.items i on i.id=s.item_id where s.id=new.scan_id;
 if v_item_id is null or v_owner_id is null then return new; end if;
 insert into public.notifications(user_id,item_id,message_id,type,title,body) values(v_owner_id,v_item_id,new.id,'message','새 메시지가 도착했습니다',v_item_name||'에 새 메시지가 도착했습니다.') on conflict(message_id) where message_id is not null do nothing;
 return new;
exception when others then return new;
end; $$;

create or replace function public.support_notify_reply() returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
declare v_user_id uuid; v_subject text;
begin
 if new.admin_user_id is null then return new; end if;
 select user_id,subject into v_user_id,v_subject from public.support_tickets where id=new.ticket_id;
 if v_user_id is not null then insert into public.notifications(user_id,type,title,body) values(v_user_id,'support_reply','고객센터 답변이 도착했습니다',coalesce(v_subject,'문의하신 내용에 답변이 등록되었습니다.')) on conflict do nothing; end if;
 return new;
exception when others then return new;
end; $$;

drop policy if exists "Users can view accessible scans" on public.scans;
create policy "Users can view accessible scans" on public.scans for select using ((select is_safetag_admin()) or ((select safetag_password_verified()) and exists(select 1 from public.items i where i.id=scans.item_id and i.user_id=(select auth.uid()))));

drop policy if exists "Thread participants can view messages" on public.messages;
create policy "Thread participants can view messages" on public.messages for select using ((select is_safetag_admin()) or (select auth.uid())=sender_id or ((select safetag_password_verified()) and exists(select 1 from public.scans s join public.items i on i.id=s.item_id where s.id=messages.scan_id and i.user_id=(select auth.uid()))));
