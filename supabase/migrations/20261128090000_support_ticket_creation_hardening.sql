-- SafeTag support ticket creation compatibility and RLS hardening.
-- The UI exposes a report category; include it in the persisted category domain.
alter table public.support_tickets
  alter column status set default 'open',
  alter column status set not null;

alter table public.support_tickets
  drop constraint if exists support_tickets_category_check;
alter table public.support_tickets
  add constraint support_tickets_category_check
  check (category in ('account','qr','purchase','lost_found','technical','privacy','report','other'));

drop policy if exists "Users can create support tickets" on public.support_tickets;
create policy "Users can create support tickets"
  on public.support_tickets
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and user_id is not null
    and char_length(btrim(coalesce(email,''))) <= 320
  );

drop policy if exists "Users and permitted admins can insert ticket replies" on public.support_replies;
create policy "Users and permitted admins can insert ticket replies"
  on public.support_replies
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

create index if not exists support_tickets_user_created_idx
  on public.support_tickets(user_id, created_at desc);
