create or replace function public.get_my_shared_items()
returns table (
  id uuid,
  name text,
  description text,
  category text,
  brand text,
  color text,
  status text,
  image_url text,
  qr_token text,
  qr_active boolean,
  qr_design text,
  created_at timestamptz,
  updated_at timestamptz,
  user_id uuid,
  owner_name text,
  owner_email text
)
language sql
security definer
stable
set search_path = ''
as $$
  select
    i.id,
    i.name,
    coalesce(i.description, ''),
    coalesce(i.category, 'other'),
    i.brand,
    i.color,
    i.status,
    i.image_url,
    i.qr_token,
    i.qr_active,
    i.qr_design,
    i.created_at,
    i.updated_at,
    i.user_id,
    coalesce(u.full_name, u.email),
    u.email
  from public.item_members m
  join public.items i on i.id = m.item_id
  join public.users u on u.id = i.user_id
  where m.user_id = auth.uid()
  order by i.created_at desc;
$$;

revoke all on function public.get_my_shared_items() from public;
revoke all on function public.get_my_shared_items() from anon;
grant execute on function public.get_my_shared_items() to authenticated;
