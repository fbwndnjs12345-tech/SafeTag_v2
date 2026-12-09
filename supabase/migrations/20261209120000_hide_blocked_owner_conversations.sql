-- Persist owner-side conversation hiding after a block, including across reloads.
-- The owner can still retain the underlying messages for moderation/legal handling;
-- blocked conversations are simply omitted from the active inbox RPC.
begin;

create or replace function public.get_owner_message_conversations()
returns table (
  conversation_id uuid,
  item_id uuid,
  item_name text,
  latest_message text,
  latest_sender_type text,
  latest_message_at timestamptz,
  unread_count bigint
)
language sql
security definer
set search_path = ''
stable
as $function$
  select
    s.id,
    i.id,
    i.name,
    latest.content,
    case when latest.sender_id is null then 'finder' else 'owner' end::text,
    latest.created_at,
    coalesce(unread.unread_count, 0)::bigint
  from public.scans s
  join public.items i on i.id = s.item_id
  cross join lateral (
    select m.content, m.sender_id, m.created_at
    from public.messages m
    where m.scan_id = s.id
    order by m.created_at desc, m.id desc
    limit 1
  ) latest
  left join lateral (
    select count(*)::bigint as unread_count
    from public.messages m
    where m.scan_id = s.id
      and m.sender_id is null
      and m.read_at is null
  ) unread on true
  where i.user_id = (select auth.uid())
    and s.is_blocked = false
  order by latest.created_at desc;
$function$;

revoke all on function public.get_owner_message_conversations() from public, anon;
grant execute on function public.get_owner_message_conversations() to authenticated;

commit;
