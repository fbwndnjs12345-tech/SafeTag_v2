-- Consolidate customer support, admin data visibility, and web push hardening.
drop policy if exists "Users can view accessible items" on public.items;
create policy "Users can view accessible items"
on public.items for select to authenticated
using (
  (select is_safetag_admin())
  or (
    (select safetag_password_verified())
    and (
      (select auth.uid()) = user_id
      or (select is_item_member(items.id, (select auth.uid())))
    )
  )
);

drop policy if exists "Users can view accessible profiles" on public.users;
create policy "Users can view accessible profiles"
on public.users for select to authenticated
using ((select is_safetag_admin()) or (select auth.uid()) = id);

drop policy if exists "Users can insert ticket replies" on public.support_replies;
create policy "Users can insert ticket replies"
on public.support_replies for insert to authenticated
with check (
  admin_user_id is null
  and exists (
    select 1 from public.support_tickets t
    where t.id = ticket_id
      and t.user_id = (select auth.uid())
      and t.status <> 'closed'
  )
);

create or replace function public.support_notify_reply()
returns trigger language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_user_id uuid; v_subject text;
begin
  if new.admin_user_id is null then return new; end if;
  select user_id, subject into v_user_id, v_subject from public.support_tickets where id = new.ticket_id;
  if v_user_id is not null then
    insert into public.notifications(user_id, type, title, body)
    values (v_user_id, 'support_reply', '고객센터 답변이 도착했습니다',
            coalesce(v_subject, '문의하신 내용에 답변이 등록되었습니다.'));
  end if;
  return new;
end;
$$;

-- Email notification consent is no longer a user-facing feature.
-- QR scan push preference remains the only per-event notification preference.
