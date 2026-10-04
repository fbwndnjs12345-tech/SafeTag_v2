create table if not exists public.support_tickets (
  id uuid primary key default gen_random_uuid(), user_id uuid references auth.users(id) on delete set null,
  email text not null, category text not null check (category in ('account','qr','purchase','lost_found','technical','privacy','other')),
  subject text not null check (char_length(btrim(subject)) between 2 and 120),
  message text not null check (char_length(btrim(message)) between 10 and 5000),
  status text not null default 'open' check (status in ('open','in_progress','resolved','closed')),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists public.support_replies (
  id uuid primary key default gen_random_uuid(), ticket_id uuid not null references public.support_tickets(id) on delete cascade,
  admin_user_id uuid references auth.users(id) on delete set null, message text not null check (char_length(btrim(message)) between 1 and 5000),
  created_at timestamptz not null default now()
);
create table if not exists public.support_faqs (
  id uuid primary key default gen_random_uuid(), category text not null default 'general',
  question text not null check (char_length(btrim(question)) between 2 and 300),
  answer text not null check (char_length(btrim(answer)) between 2 and 10000),
  sort_order integer not null default 0, is_published boolean not null default true,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index if not exists support_tickets_user_idx on public.support_tickets(user_id, created_at desc);
create index if not exists support_tickets_status_idx on public.support_tickets(status, updated_at desc);
create index if not exists support_replies_ticket_idx on public.support_replies(ticket_id, created_at);
create index if not exists support_faqs_published_idx on public.support_faqs(is_published, sort_order, created_at);
alter table public.support_tickets enable row level security;
alter table public.support_replies enable row level security;
alter table public.support_faqs enable row level security;
create policy "Users can create support tickets" on public.support_tickets for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Users and admins can view support tickets" on public.support_tickets for select to authenticated using ((select auth.uid()) = user_id or exists (select 1 from public.admins a where a.user_id = (select auth.uid())));
create policy "Admins can update support tickets" on public.support_tickets for update to authenticated using (exists (select 1 from public.admins a where a.user_id = (select auth.uid()))) with check (exists (select 1 from public.admins a where a.user_id = (select auth.uid())));
create policy "Users and admins can view ticket replies" on public.support_replies for select to authenticated using (exists (select 1 from public.support_tickets t where t.id = ticket_id and t.user_id = (select auth.uid())) or exists (select 1 from public.admins a where a.user_id = (select auth.uid())));
create policy "Admins can create ticket replies" on public.support_replies for insert to authenticated with check ((select auth.uid()) = admin_user_id and exists (select 1 from public.admins a where a.user_id = (select auth.uid())));
create policy "Users and admins can view FAQs" on public.support_faqs for select to anon, authenticated using (is_published = true or exists (select 1 from public.admins a where a.user_id = (select auth.uid())));
create policy "Admins can insert FAQs" on public.support_faqs for insert to authenticated with check (exists (select 1 from public.admins a where a.user_id = (select auth.uid())));
create policy "Admins can update FAQs" on public.support_faqs for update to authenticated using (exists (select 1 from public.admins a where a.user_id = (select auth.uid()))) with check (exists (select 1 from public.admins a where a.user_id = (select auth.uid())));
create policy "Admins can delete FAQs" on public.support_faqs for delete to authenticated using (exists (select 1 from public.admins a where a.user_id = (select auth.uid())));
create or replace function public.support_touch_updated_at() returns trigger language plpgsql security invoker set search_path = public, pg_temp as $$ begin new.updated_at = now(); return new; end; $$;
revoke execute on function public.support_touch_updated_at() from public, anon, authenticated;
create trigger support_tickets_touch_updated_at before update on public.support_tickets for each row execute function public.support_touch_updated_at();
create trigger support_faqs_touch_updated_at before update on public.support_faqs for each row execute function public.support_touch_updated_at();
create or replace function public.support_notify_reply() returns trigger language plpgsql security definer set search_path = public, pg_temp as $$ declare v_user_id uuid; v_subject text; begin select user_id, subject into v_user_id, v_subject from public.support_tickets where id = new.ticket_id; if v_user_id is not null then insert into public.notifications(user_id, type, title, body) values (v_user_id, 'support_reply', '고객센터 답변이 도착했습니다', coalesce(v_subject, '문의하신 내용에 답변이 등록되었습니다.')); end if; return new; end; $$;
revoke execute on function public.support_notify_reply() from public, anon, authenticated;
create trigger support_reply_notification after insert on public.support_replies for each row execute function public.support_notify_reply();