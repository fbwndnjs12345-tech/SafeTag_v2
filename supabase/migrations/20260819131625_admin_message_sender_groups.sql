-- Group Admin messages by sender while preserving the existing item-group RPC.
-- Each sender group contains its messages so the Admin UI can present
-- "sender -> messages" without broad direct table access.

create or replace function public.admin_list_message_sender_groups(
  p_search text default '',
  p_since timestamptz default null,
  p_limit integer default 20,
  p_offset integer default 0
)
returns table (
  sender_id uuid,
  sender_name text,
  sender_email text,
  message_count bigint,
  latest_message_id uuid,
  latest_message_at timestamptz,
  messages jsonb,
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
      m.sender_id,
      m.content,
      m.created_at,
      s.item_id,
      i.name as item_name,
      sender_user.full_name as sender_name,
      sender_user.email as sender_email
    from public.messages m
    join public.scans s on s.id = m.scan_id
    join public.items i on i.id = s.item_id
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
        or sender_user.full_name ilike '%' || trim(p_search) || '%'
        or sender_user.email ilike '%' || trim(p_search) || '%'
      )
  ),
  grouped as (
    select
      f.sender_id,
      max(f.sender_name) as sender_name,
      max(f.sender_email) as sender_email,
      count(*) as message_count,
      (array_agg(f.id order by f.created_at desc, f.id desc))[1] as latest_message_id,
      max(f.created_at) as latest_message_at,
      jsonb_agg(
        jsonb_build_object(
          'id', f.id,
          'item_id', f.item_id,
          'item_name', f.item_name,
          'content', f.content,
          'created_at', f.created_at
        )
        order by f.created_at desc, f.id desc
      ) as messages
    from filtered f
    group by f.sender_id
  )
  select
    g.*,
    count(*) over () as total_count
  from grouped g
  order by g.latest_message_at desc, coalesce(g.sender_name, g.sender_email, '비회원'), g.sender_id
  limit greatest(1, least(coalesce(p_limit, 20), 100))
  offset greatest(coalesce(p_offset, 0), 0);
$$;

revoke all on function public.admin_list_message_sender_groups(text, timestamptz, integer, integer) from public, anon, authenticated;
grant execute on function public.admin_list_message_sender_groups(text, timestamptz, integer, integer) to authenticated;
