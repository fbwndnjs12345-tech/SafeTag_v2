-- Restore a server-enforced free quota for virtual/direct registrations.
-- Physical SafeTag sticker registrations (product_type = 'sticker') remain unlimited.
begin;

alter table public.users
  add column if not exists item_limit integer not null default 3;
alter table public.users alter column item_limit set default 3;
alter table public.users drop constraint if exists users_item_limit_check;
alter table public.users add constraint users_item_limit_check check (item_limit between 1 and 1000);

create or replace function public.enforce_item_limit_before_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_current_count bigint;
  v_current_limit integer;
  v_product_type text;
begin
  if new.user_id is null then
    raise exception 'User is required';
  end if;

  -- A shipped physical sticker is paid and is explicitly exempt from the free quota.
  select s.product_type into v_product_type
  from public.qr_stickers s
  where s.qr_token = new.qr_token
  limit 1;
  if v_product_type = 'sticker' then
    return new;
  end if;

  perform pg_advisory_xact_lock(hashtextextended(new.user_id::text, 0));
  select coalesce(u.item_limit, 3) into v_current_limit
  from public.users u
  where u.id = new.user_id
  for update;
  if v_current_limit is null then
    raise exception 'User profile not found';
  end if;

  select count(*) into v_current_count
  from public.items i
  where i.user_id = new.user_id;
  if v_current_count >= v_current_limit then
    raise exception 'ITEM_LIMIT_REACHED:%', v_current_limit;
  end if;
  return new;
end;
$$;

revoke all on function public.enforce_item_limit_before_insert() from public, anon;
drop trigger if exists trg_enforce_item_limit_before_insert on public.items;
create trigger trg_enforce_item_limit_before_insert
before insert on public.items
for each row execute function public.enforce_item_limit_before_insert();

commit;
