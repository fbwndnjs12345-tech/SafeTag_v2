alter table public.users
  add column if not exists push_notifications_enabled boolean not null default true,
  add column if not exists push_scan_notifications_enabled boolean not null default true;

create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  user_agent text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now()
);

alter table public.push_subscriptions enable row level security;
revoke all on table public.push_subscriptions from anon;
grant select, insert, update, delete on table public.push_subscriptions to authenticated;

drop policy if exists "Users can view own push subscriptions" on public.push_subscriptions;
create policy "Users can view own push subscriptions" on public.push_subscriptions for select using (auth.uid() = user_id);
drop policy if exists "Users can insert own push subscriptions" on public.push_subscriptions;
create policy "Users can insert own push subscriptions" on public.push_subscriptions for insert with check (auth.uid() = user_id);
drop policy if exists "Users can update own push subscriptions" on public.push_subscriptions;
create policy "Users can update own push subscriptions" on public.push_subscriptions for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "Users can delete own push subscriptions" on public.push_subscriptions;
create policy "Users can delete own push subscriptions" on public.push_subscriptions for delete using (auth.uid() = user_id);

create index if not exists push_subscriptions_user_id_idx on public.push_subscriptions(user_id);
create index if not exists push_subscriptions_last_seen_at_idx on public.push_subscriptions(last_seen_at);

drop trigger if exists set_push_subscriptions_updated_at on public.push_subscriptions;
create trigger set_push_subscriptions_updated_at before update on public.push_subscriptions
for each row execute function public.set_updated_at();

create or replace function public.dispatch_web_push_notification()
returns trigger language plpgsql security definer
set search_path = public, pg_catalog, vault, net
as $$
declare v_secret text;
begin
  select decrypted_secret into v_secret
  from vault.decrypted_secrets
  where name = 'safetag_web_push_webhook_secret' limit 1;

  if v_secret is null then return new; end if;

  perform net.http_post(
    url := 'https://qftghkiqjruurggtsduu.supabase.co/functions/v1/web-push',
    headers := jsonb_build_object('Content-Type','application/json','Authorization','Bearer ' || v_secret),
    body := jsonb_build_object('type','INSERT','table','notifications','schema','public','record',to_jsonb(new),'old_record',null),
    timeout_milliseconds := 2000
  );
  return new;
exception when others then return new;
end;
$$;

revoke all on function public.dispatch_web_push_notification() from public, anon, authenticated;

drop trigger if exists notifications_web_push_dispatch on public.notifications;
create trigger notifications_web_push_dispatch after insert on public.notifications
for each row execute function public.dispatch_web_push_notification();
