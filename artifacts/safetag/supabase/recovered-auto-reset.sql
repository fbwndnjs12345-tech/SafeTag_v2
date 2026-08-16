-- SafeTag: automatically return recovered items to active after 24 hours.
-- Existing items are preserved. No QR token or ownership data is changed.
-- Run this migration in the Supabase SQL Editor for the live project.

alter table public.items
  add column if not exists recovered_at timestamptz;

create or replace function public.set_recovered_at()
returns trigger
language plpgsql
as $$
begin
  if new.status = 'recovered' and (tg_op = 'INSERT' or old.status <> 'recovered') then
    new.recovered_at = now();
  elsif new.status <> 'recovered' then
    new.recovered_at = null;
  end if;
  return new;
end;
$$;

drop trigger if exists set_items_recovered_at on public.items;
create trigger set_items_recovered_at
  before insert or update on public.items
  for each row execute procedure public.set_recovered_at();

create or replace function public.auto_reset_recovered_items()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.items
  set status = 'active',
      recovered_at = null
  where status = 'recovered'
    and coalesce(recovered_at, updated_at) <= now() - interval '24 hours';
end;
$$;

-- Supabase projects can run this through the pg_cron extension.
create extension if not exists pg_cron;

select cron.unschedule(jobid)
from cron.job
where jobname = 'safetag-auto-reset-recovered-items';

select cron.schedule(
  'safetag-auto-reset-recovered-items',
  '* * * * *',
  $$select public.auto_reset_recovered_items();$$
);
