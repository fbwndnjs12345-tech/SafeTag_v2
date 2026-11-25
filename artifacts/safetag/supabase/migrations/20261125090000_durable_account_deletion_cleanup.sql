-- Durable, retryable cleanup for account-owned Storage objects.
-- The Auth identity is deleted only after the cleanup job has been persisted.
create table if not exists public.account_deletion_cleanup_jobs (
  user_id uuid primary key,
  status text not null default 'pending'
    check (status in ('pending','processing','completed','failed')),
  attempts integer not null default 0 check (attempts >= 0),
  next_attempt_at timestamptz not null default now(),
  locked_at timestamptz,
  last_error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  completed_at timestamptz
);

alter table public.account_deletion_cleanup_jobs enable row level security;
revoke all on public.account_deletion_cleanup_jobs from public, anon, authenticated;

-- The old client-callable RPC is revoked. Account deletion is performed only
-- by the authenticated Edge Function using the service role after validating
-- the caller's JWT and recent authentication.
revoke all on function public.delete_current_user_account() from public, anon, authenticated;

create or replace function public.delete_user_account(p_user_id uuid)
returns void
language plpgsql
security definer
set search_path to ''
as $$
declare
  v_deleted integer;
begin
  if p_user_id is null or not exists (select 1 from auth.users where id = p_user_id) then
    raise exception 'USER_NOT_FOUND';
  end if;
  if exists (select 1 from public.admins where user_id = p_user_id and is_final_admin = true) then
    raise exception 'FINAL_ADMIN_CANNOT_DELETE_ACCOUNT';
  end if;

  insert into public.account_deletion_cleanup_jobs(user_id, status, attempts, next_attempt_at, updated_at)
  values (p_user_id, 'pending', 0, clock_timestamp(), clock_timestamp())
  on conflict (user_id) do update
    set status = case when public.account_deletion_cleanup_jobs.status = 'completed'
                      then 'completed' else 'pending' end,
        attempts = case when public.account_deletion_cleanup_jobs.status = 'completed'
                        then public.account_deletion_cleanup_jobs.attempts else 0 end,
        next_attempt_at = clock_timestamp(),
        locked_at = null,
        last_error = null,
        updated_at = clock_timestamp()
    where public.account_deletion_cleanup_jobs.status <> 'completed';

  delete from public.admins where user_id = p_user_id;
  delete from public.users where id = p_user_id;
  delete from auth.users where id = p_user_id;
  get diagnostics v_deleted = row_count;
  if v_deleted = 0 then raise exception 'USER_NOT_FOUND'; end if;
end;
$$;
revoke all on function public.delete_user_account(uuid) from public, anon, authenticated;
grant execute on function public.delete_user_account(uuid) to service_role;

create or replace function public.claim_account_deletion_cleanup_jobs(p_limit integer default 10)
returns table(user_id uuid, attempts integer)
language plpgsql
security definer
set search_path to ''
as $$
begin
  if p_limit < 1 or p_limit > 50 then
    raise exception 'INVALID_BATCH_SIZE';
  end if;

  return query
  with candidates as (
    select j.user_id
    from public.account_deletion_cleanup_jobs j
    where j.attempts < 10
      and (
        (j.status = 'pending' and j.next_attempt_at <= clock_timestamp())
        or (j.status = 'processing' and j.locked_at < clock_timestamp() - interval '10 minutes')
      )
    order by j.created_at
    for update skip locked
    limit p_limit
  )
  update public.account_deletion_cleanup_jobs j
     set status = 'processing',
         attempts = j.attempts + 1,
         locked_at = clock_timestamp(),
         updated_at = clock_timestamp()
    from candidates c
   where j.user_id = c.user_id
  returning j.user_id, j.attempts;
end;
$$;
revoke all on function public.claim_account_deletion_cleanup_jobs(integer) from public, anon, authenticated;
grant execute on function public.claim_account_deletion_cleanup_jobs(integer) to service_role;

create or replace function public.finish_account_deletion_cleanup_job(p_user_id uuid, p_error text default null)
returns void
language plpgsql
security definer
set search_path to ''
as $$
begin
  if p_user_id is null then raise exception 'INVALID_USER_ID'; end if;

  update public.account_deletion_cleanup_jobs
     set status = case
           when p_error is null then 'completed'
           when attempts >= 10 then 'failed'
           else 'pending'
         end,
         next_attempt_at = case
           when p_error is null then next_attempt_at
           else clock_timestamp() + make_interval(secs => least(3600, 30 * power(2, greatest(attempts - 1, 0))::integer))
         end,
         locked_at = null,
         last_error = case when p_error is null then null else left(p_error, 500) end,
         completed_at = case when p_error is null then clock_timestamp() else null end,
         updated_at = clock_timestamp()
   where user_id = p_user_id and status = 'processing';

  if not found then raise exception 'CLEANUP_JOB_NOT_PROCESSING'; end if;
end;
$$;
revoke all on function public.finish_account_deletion_cleanup_job(uuid, text) from public, anon, authenticated;
grant execute on function public.finish_account_deletion_cleanup_job(uuid, text) to service_role;

create or replace function public.cancel_account_deletion_cleanup_job(p_user_id uuid, p_error text default 'ACCOUNT_DELETION_FAILED')
returns void
language plpgsql
security definer
set search_path to ''
as $$
begin
  update public.account_deletion_cleanup_jobs
     set status = 'failed', last_error = left(coalesce(p_error, 'ACCOUNT_DELETION_FAILED'), 500),
         locked_at = null, updated_at = clock_timestamp()
   where user_id = p_user_id and status <> 'completed';
end;
$$;
revoke all on function public.cancel_account_deletion_cleanup_job(uuid, text) from public, anon, authenticated;
grant execute on function public.cancel_account_deletion_cleanup_job(uuid, text) to service_role;

create index if not exists account_deletion_cleanup_due_idx
  on public.account_deletion_cleanup_jobs(status, next_attempt_at, created_at);

do $$
begin
  if not exists (select 1 from cron.job where jobname = 'safetag-account-deletion-cleanup') then
    perform cron.schedule(
      'safetag-account-deletion-cleanup',
      '*/5 * * * *',
      $job$
        select net.http_post(
          url := 'https://qftghkiqjruurggtsduu.supabase.co/functions/v1/account-deletion-cleanup',
          headers := jsonb_build_object(
            'Content-Type', 'application/json',
            'Authorization', 'Bearer ' || (
              select decrypted_secret from vault.decrypted_secrets
              where name = 'safetag_web_push_webhook_secret' limit 1
            )
          ),
          body := '{}'::jsonb,
          timeout_milliseconds := 10000
        );
      $job$
    );
  end if;
end
$$;
