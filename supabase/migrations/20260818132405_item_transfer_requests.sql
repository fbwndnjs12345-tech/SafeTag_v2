create table if not exists public.item_transfer_requests (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references public.items(id) on delete cascade,
  from_user_id uuid not null references public.users(id) on delete cascade,
  to_user_id uuid not null references public.users(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending','accepted','rejected','cancelled')),
  created_at timestamptz not null default now(),
  responded_at timestamptz,
  constraint item_transfer_requests_not_self check (from_user_id <> to_user_id)
);

create index if not exists idx_item_transfer_requests_to_status on public.item_transfer_requests(to_user_id, status, created_at desc);
create index if not exists idx_item_transfer_requests_from_status on public.item_transfer_requests(from_user_id, status, created_at desc);
create index if not exists idx_item_transfer_requests_item_status on public.item_transfer_requests(item_id, status);
create unique index if not exists uq_item_transfer_pending on public.item_transfer_requests(item_id) where status = 'pending';

alter table public.item_transfer_requests enable row level security;

drop policy if exists "Users can view their transfer requests" on public.item_transfer_requests;
create policy "Users can view their transfer requests"
  on public.item_transfer_requests
  for select
  to authenticated
  using ((select auth.uid()) = from_user_id or (select auth.uid()) = to_user_id);

revoke all on table public.item_transfer_requests from anon;
grant select on table public.item_transfer_requests to authenticated;

create or replace function public.request_item_transfer(p_item_id uuid, p_recipient_email text)
returns public.item_transfer_requests
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := auth.uid();
  recipient_id uuid;
  item_owner uuid;
  normalized_email text := lower(btrim(p_recipient_email));
  result public.item_transfer_requests;
begin
  if current_user_id is null then raise exception 'Not authenticated'; end if;
  if normalized_email = '' then raise exception 'Recipient email is required'; end if;
  select i.user_id into item_owner from public.items i where i.id = p_item_id for update;
  if item_owner is null then raise exception 'Item not found'; end if;
  if item_owner <> current_user_id then raise exception 'Not authorized'; end if;
  select u.id into recipient_id from public.users u where lower(u.email) = normalized_email and u.is_active = true limit 1;
  if recipient_id is null then raise exception 'Recipient account not found'; end if;
  if recipient_id = current_user_id then raise exception 'You cannot transfer an item to yourself'; end if;
  if exists (select 1 from public.item_transfer_requests r where r.item_id = p_item_id and r.status = 'pending') then raise exception 'A transfer request is already pending for this item'; end if;
  insert into public.item_transfer_requests (item_id, from_user_id, to_user_id) values (p_item_id, current_user_id, recipient_id) returning * into result;
  return result;
end;
$$;

create or replace function public.respond_item_transfer(p_request_id uuid, p_accept boolean)
returns public.item_transfer_requests
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := auth.uid();
  request_row public.item_transfer_requests;
  item_owner uuid;
  recipient_limit integer;
  recipient_count integer;
  updated_request public.item_transfer_requests;
begin
  if current_user_id is null then raise exception 'Not authenticated'; end if;
  select * into request_row from public.item_transfer_requests where id = p_request_id for update;
  if request_row.id is null then raise exception 'Transfer request not found'; end if;
  if request_row.to_user_id <> current_user_id then raise exception 'Not authorized'; end if;
  if request_row.status <> 'pending' then raise exception 'Transfer request is no longer pending'; end if;
  if not p_accept then
    update public.item_transfer_requests set status = 'rejected', responded_at = now() where id = p_request_id returning * into updated_request;
    return updated_request;
  end if;
  select i.user_id into item_owner from public.items i where i.id = request_row.item_id for update;
  if item_owner is null then raise exception 'Item no longer exists'; end if;
  if item_owner <> request_row.from_user_id then raise exception 'Item ownership has changed'; end if;
  select item_limit into recipient_limit from public.users where id = current_user_id for update;
  select count(*) into recipient_count from public.items where user_id = current_user_id;
  if recipient_count >= recipient_limit then raise exception 'The recipient has reached the item registration limit'; end if;
  update public.items set user_id = current_user_id, updated_at = now() where id = request_row.item_id;
  update public.item_transfer_requests set status = 'accepted', responded_at = now() where id = p_request_id returning * into updated_request;
  update public.item_transfer_requests set status = 'cancelled', responded_at = now() where item_id = request_row.item_id and status = 'pending' and id <> p_request_id;
  return updated_request;
end;
$$;

create or replace function public.cancel_item_transfer(p_request_id uuid)
returns public.item_transfer_requests
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := auth.uid();
  result public.item_transfer_requests;
begin
  if current_user_id is null then raise exception 'Not authenticated'; end if;
  update public.item_transfer_requests set status = 'cancelled', responded_at = now() where id = p_request_id and from_user_id = current_user_id and status = 'pending' returning * into result;
  if result.id is null then raise exception 'Not authorized or request is no longer pending'; end if;
  return result;
end;
$$;

revoke all on function public.request_item_transfer(uuid,text) from public;
revoke all on function public.request_item_transfer(uuid,text) from anon;
grant execute on function public.request_item_transfer(uuid,text) to authenticated;
revoke all on function public.respond_item_transfer(uuid,boolean) from public;
revoke all on function public.respond_item_transfer(uuid,boolean) from anon;
grant execute on function public.respond_item_transfer(uuid,boolean) to authenticated;
revoke all on function public.cancel_item_transfer(uuid) from public;
revoke all on function public.cancel_item_transfer(uuid) from anon;
grant execute on function public.cancel_item_transfer(uuid) to authenticated;
