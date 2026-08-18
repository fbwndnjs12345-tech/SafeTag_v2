create or replace function public.get_my_item_transfer_requests()
returns table (
  id uuid,
  item_id uuid,
  item_name text,
  from_user_id uuid,
  from_name text,
  from_email text,
  to_user_id uuid,
  to_name text,
  to_email text,
  status text,
  created_at timestamptz,
  responded_at timestamptz
)
language sql
security definer
set search_path = ''
as $$
  select r.id, r.item_id, i.name, r.from_user_id, fu.full_name, fu.email,
         r.to_user_id, tu.full_name, tu.email, r.status, r.created_at, r.responded_at
  from public.item_transfer_requests r
  join public.items i on i.id = r.item_id
  join public.users fu on fu.id = r.from_user_id
  join public.users tu on tu.id = r.to_user_id
  where (select auth.uid()) = r.from_user_id or (select auth.uid()) = r.to_user_id
  order by r.created_at desc;
$$;

revoke all on function public.get_my_item_transfer_requests() from public;
revoke all on function public.get_my_item_transfer_requests() from anon;
grant execute on function public.get_my_item_transfer_requests() to authenticated;
