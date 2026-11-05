-- Allow a ticket owner to continue the conversation without impersonating an admin.
-- Admin replies remain governed by the existing admin-only insert policy.
drop policy if exists "Users can reply to own support tickets" on public.support_replies;
create policy "Users can reply to own support tickets"
  on public.support_replies
  for insert
  to authenticated
  with check (
    admin_user_id is null
    and exists (
      select 1
      from public.support_tickets t
      where t.id = support_replies.ticket_id
        and t.user_id = (select auth.uid())
        and t.status <> 'closed'
    )
  );

-- Notify the customer only when an administrator responds. A customer reply
-- reopens a resolved ticket, but cannot reopen a ticket explicitly closed by support.
create or replace function public.support_notify_reply()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid;
  v_subject text;
  v_status text;
begin
  select t.user_id, t.subject, t.status
    into v_user_id, v_subject, v_status
  from public.support_tickets t
  where t.id = new.ticket_id;

  if new.admin_user_id is null then
    if v_user_id is not null and v_status <> 'closed' then
      update public.support_tickets
      set status = 'open',
          updated_at = now()
      where id = new.ticket_id
        and status <> 'closed';
    end if;
  elsif v_user_id is not null then
    insert into public.notifications(user_id, type, title, body)
    values (
      v_user_id,
      'support_reply',
      '고객센터 답변이 도착했습니다',
      coalesce(v_subject, '문의하신 내용에 답변이 등록되었습니다.')
    );
  end if;

  return new;
end;
$$;

revoke execute on function public.support_notify_reply() from public, anon, authenticated;
