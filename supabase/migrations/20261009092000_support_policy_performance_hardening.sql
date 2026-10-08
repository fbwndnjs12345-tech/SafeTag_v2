drop policy if exists "Permitted admins can create ticket replies" on public.support_replies;
drop policy if exists "Users can insert ticket replies" on public.support_replies;
create policy "Users and permitted admins can insert ticket replies" on public.support_replies
for insert to authenticated
with check (
  (
    admin_user_id is null
    and exists (
      select 1 from public.support_tickets t
      where t.id = support_replies.ticket_id
        and t.user_id = (select auth.uid())
        and t.status <> 'closed'
    )
  )
  or (
    admin_user_id = (select auth.uid())
    and (select public.admin_has_permission('messages.manage'))
  )
);

drop policy if exists "Users and permitted admins can view ticket replies" on public.support_replies;
create policy "Users and permitted admins can view ticket replies" on public.support_replies
for select to authenticated
using (
  exists (
    select 1 from public.support_tickets t
    where t.id = support_replies.ticket_id
      and t.user_id = (select auth.uid())
  )
  or (select public.admin_has_permission('messages.view'))
);

drop policy if exists "Users and permitted admins can view support tickets" on public.support_tickets;
create policy "Users and permitted admins can view support tickets" on public.support_tickets
for select to authenticated
using (
  (select auth.uid()) = user_id
  or (select public.admin_has_permission('messages.view'))
);

drop policy if exists "Permitted admins can update support tickets" on public.support_tickets;
create policy "Permitted admins can update support tickets" on public.support_tickets
for update to authenticated
using ((select public.admin_has_permission('messages.manage')))
with check ((select public.admin_has_permission('messages.manage')));

create index if not exists admin_announcements_created_by_idx
on public.admin_announcements(created_by);