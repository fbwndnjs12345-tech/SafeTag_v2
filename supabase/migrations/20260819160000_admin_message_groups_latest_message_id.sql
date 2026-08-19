-- Expose the actual latest message id so Admin can open the full message content.
-- Keep authorization inside the existing security-definer RPC.

drop function if exists public.admin_list_message_groups(text, timestamptz, integer, integer);

create function public.admin_list_message_groups(
  p_search text default '',
  p_since timestamptz default null,
  p_limit integer default 20,
  p_offset integer default 0
)
returns table (
  item_id uuid,
  item_name text,
  message_count bigint,
  latest_message_id uuid,
  latest_message text,
  latest_message_at timestamptz,
  owner_id uuid,
  owner_name text,
  owner_email text,
  latest_sender_id uuid,
  latest_sender_name text,
  latest_sender_email text,
  total_count bigint
)
language sql
security definer
set search_path = ''
stable
as $$
  with filtered as (
    select
      m.id,
      m.scan_id,
      m.sender_id,
      m.content,
      m.created_at,
      s.item_id,
      i.name as item_name,
      i.user_id as owner_id,
      owner_user.full_name as owner_name,
      owner_user.email as owner_email,
      sender_user.full_name as sender_name,
      sender_user.email as sender_email
    from public.messages m
    join public.scans s on s.id = m.scan_id
    join public.items i on i.id = s.item_id
    join public.users owner_user on owner_user.id = i.user_id
    left join public.users sender_user on sender_user.id = m.sender_id
    where (select public.is_safetag_admin())
      and (p_since is null or m.created_at >= p_since)
      and (
        nullif(trim(p_search), '') is null
        or m.content ilike '%' || trim(p_search) || '%'
        or m.id::text ilike '%' || trim(p_search) || '%'
        or m.scan_id::text ilike '%' || trim(p_search) || '%'
        or i.id::text ilike '%' || trim(p_search) || '%'
        or i.name ilike '%' || trim(p_search) || '%'
        or owner_user.full_name ilike '%' || trim(p_search) || '%'
        or owner_user.email ilike '%' || trim(p_search) || '%'
        or sender_user.full_name ilike '%' || trim(p_search) || '%'
        or sender_user.email ilike '%' || trim(p_search) || '%'
      )
  ),
  grouped as (
    select
      f.item_id,
      max(f.item_name) as item_name,
      count(*) as message_count,
      (array_agg(f.id order by f.created_at desc, f.id desc))[1] as latest_message_id,
      (array_agg(f.content order by f.created_at desc, f.id desc))[1] as latest_message,
      max(f.created_at) as latest_message_at,
      (array_agg(f.owner_id order by f.created_at desc, f.id desc))[1] as owner_id,
      (array_agg(f.owner_name order by f.created_at desc, f.id desc))[1] as owner_name,
      (array_agg(f.owner_email order by f.created_at desc, f.id desc))[1] as owner_email,
      (array_agg(f.sender_id order by f.created_at desc, f.id desc))[1] as latest_sender_id,
      (array_agg(f.sender_name order by f.created_at desc, f.id desc))[1] as latest_sender_name,
      (array_agg(f.sender_email order by f.created_at desc, f.id desc))[1] as latest_sender_email
    from filtered f
    group by f.item_id
  )
  select
    g.*,
    count(*) over () as total_count
  from grouped g
  order by g.latest_message_at desc, g.item_id
  limit greatest(1, least(coalesce(p_limit, 20), 100))
  offset greatest(coalesce(p_offset, 0), 0);
$$;

revoke all on function public.admin_list_message_groups(text, timestamptz, integer, integer) from public, anon, authenticated;
grant execute on function public.admin_list_message_groups(text, timestamptz, integer, integer) to authenticated;
