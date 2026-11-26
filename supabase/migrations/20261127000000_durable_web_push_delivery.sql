-- Durable web-push delivery queue.
-- This migration belongs to the repository-level Supabase migration chain.
-- The app-local copy is retained for the SafeTag artifact, but Supabase CLI
-- deployments run from the repository root and read supabase/migrations.

create table if not exists public.web_push_delivery_queue (
  id bigint generated always as identity primary key,
  notification_id uuid not null unique,
  payload jsonb not null,
  status text not null default 'pending'
    check (status in ('pending','processing','delivered','dead_letter')),
  attempts integer not null default 0 check (attempts >= 0),
  next_attempt_at timestamptz not null default now(),
  locked_at timestamptz,
  last_error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  delivered_at timestamptz
);

alter table public.web_push_delivery_queue enable row level security;
revoke all on public.web_push_delivery_queue from public, anon, authenticated;

create or replace function public.claim_web_push_delivery_jobs(p_limit integer default 25)
returns table(id bigint, notification_id uuid, payload jsonb, attempts integer)
language plpgsql
security definer
set search_path to ''
as $$
begin
  if p_limit < 1 or p_limit > 100 then
    raise exception 'INVALID_BATCH_SIZE';
  end if;

  return query
  with candidates as (
    select q.id
    from public.web_push_delivery_queue q
    where q.attempts < 10
      and (
        (q.status = 'pending' and q.next_attempt_at <= clock_timestamp())
        or (q.status = 'processing' and q.locked_at < clock_timestamp() - interval '10 minutes')
      )
    order by q.created_at
    for update skip locked
    limit p_limit
  )
  update public.web_push_delivery_queue q
     set status = 'processing',
         attempts = q.attempts + 1,
         locked_at = clock_timestamp(),
         updated_at = clock_timestamp()
    from candidates c
   where q.id = c.id
  returning q.id, q.notification_id, q.payload, q.attempts;
end;
$$;

revoke all on function public.claim_web_push_delivery_jobs(integer) from public, anon, authenticated;
grant execute on function public.claim_web_push_delivery_jobs(integer) to service_role;

create or replace function public.finish_web_push_delivery_job(p_id bigint, p_error text default null)
returns void
language plpgsql
security definer
set search_path to ''
as $$
begin
  update public.web_push_delivery_queue
     set status = case
           when p_error is null then 'delivered'
           when attempts >= 10 then 'dead_letter'
           else 'pending'
         end,
         next_attempt_at = case
           when p_error is null then next_attempt_at
           else clock_timestamp() + make_interval(
             secs => least(3600, 30 * power(2, greatest(attempts - 1, 0))::integer)
           )
         end,
         locked_at = null,
         last_error = case when p_error is null then null else left(p_error, 500) end,
         delivered_at = case when p_error is null then clock_timestamp() else null end,
         updated_at = clock_timestamp()
   where id = p_id
     and status = 'processing';

  if not found then
    raise exception 'PUSH_JOB_NOT_PROCESSING';
  end if;
end;
$$;

revoke all on function public.finish_web_push_delivery_job(bigint, text) from public, anon, authenticated;
grant execute on function public.finish_web_push_delivery_job(bigint, text) to service_role;

create index if not exists web_push_delivery_due_idx
  on public.web_push_delivery_queue(status, next_attempt_at, created_at);

-- The existing notifications_web_push_dispatch trigger already points to this
-- function. CREATE OR REPLACE keeps its trigger binding while changing the
-- implementation from a best-effort HTTP call to durable queue insertion.
create or replace function public.dispatch_web_push_notification()
returns trigger
language plpgsql
security definer
set search_path to ''
as $$
begin
  insert into public.web_push_delivery_queue(notification_id, payload)
  values (new.id, to_jsonb(new))
  on conflict (notification_id) do nothing;
  return new;
end;
$$;

revoke all on function public.dispatch_web_push_notification() from public, anon, authenticated;

-- Schedule the worker only when pg_cron is installed. The worker and pg_net
-- extension are already part of the SafeTag Supabase configuration.
do $
begin
  -- Keep this migration safe on projects where pg_cron is not enabled.
  -- The cron schema is referenced only after the extension check succeeds.
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    if not exists (
      select 1 from cron.job where jobname = 'safetag-web-push-delivery-worker'
    ) then
      perform cron.schedule(
        'safetag-web-push-delivery-worker',
        '* * * * *',
        $job$
          select net.http_post(
            url := 'https://qftghkiqjruurggtsduu.supabase.co/functions/v1/web-push-queue-worker',
            headers := jsonb_build_object(
              'Content-Type', 'application/json',
              'Authorization', 'Bearer ' || (
                select decrypted_secret
                from vault.decrypted_secrets
                where name = 'safetag_web_push_webhook_secret'
                limit 1
              )
            ),
            body := '{}'::jsonb,
            timeout_milliseconds := 10000
          );
        $job$
      );
    end if;
  end if;
end
$;
