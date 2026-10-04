create table if not exists public.edge_rate_limits (
  rate_key text primary key,
  window_started_at timestamptz not null default now(),
  request_count integer not null default 0,
  updated_at timestamptz not null default now()
);

alter table public.edge_rate_limits enable row level security;
revoke all on public.edge_rate_limits from anon, authenticated;

create or replace function public.consume_edge_rate_limit(
  p_rate_key text,
  p_limit integer,
  p_window_seconds integer
)
returns boolean
language plpgsql
security definer
set search_path to ''
as $$
declare
  v_now timestamptz := clock_timestamp();
  v_row public.edge_rate_limits%rowtype;
begin
  if p_rate_key is null or length(p_rate_key) = 0 or p_limit < 1 or p_window_seconds < 1 then
    return false;
  end if;

  insert into public.edge_rate_limits(rate_key, window_started_at, request_count, updated_at)
  values (p_rate_key, v_now, 1, v_now)
  on conflict (rate_key) do update
  set window_started_at = case
        when v_now - public.edge_rate_limits.window_started_at >= make_interval(secs => p_window_seconds)
          then v_now
        else public.edge_rate_limits.window_started_at
      end,
      request_count = case
        when v_now - public.edge_rate_limits.window_started_at >= make_interval(secs => p_window_seconds)
          then 1
        else public.edge_rate_limits.request_count + 1
      end,
      updated_at = v_now
  returning * into v_row;

  return v_row.request_count <= p_limit;
end;
$$;

revoke execute on function public.consume_edge_rate_limit(text, integer, integer) from public, anon, authenticated;
grant execute on function public.consume_edge_rate_limit(text, integer, integer) to service_role;

create index if not exists edge_rate_limits_updated_at_idx on public.edge_rate_limits(updated_at);

create or replace function public.cleanup_edge_rate_limits(
  p_older_than interval default interval '2 hours'
)
returns integer
language plpgsql
security definer
set search_path to ''
as $$
declare
  v_deleted integer;
begin
  delete from public.edge_rate_limits
  where updated_at < clock_timestamp() - p_older_than;

  get diagnostics v_deleted = row_count;
  return v_deleted;
end;
$$;

revoke execute on function public.cleanup_edge_rate_limits(interval) from public, anon, authenticated;
grant execute on function public.cleanup_edge_rate_limits(interval) to service_role;

drop policy if exists "Authenticated users can read app settings" on public.app_settings;

create policy "Authenticated users can read public app version"
on public.app_settings
for select
to authenticated
using (key = 'app_version');

do $$
begin
  if not exists (
    select 1 from cron.job where jobname = 'safetag-edge-rate-limit-cleanup'
  ) then
    perform cron.schedule(
      'safetag-edge-rate-limit-cleanup',
      '*/30 * * * *',
      'select public.cleanup_edge_rate_limits();'
    );
  end if;
end
$$;
