begin;

create or replace function public.admin_list_admins(
  p_search text default '',
  p_limit integer default 20,
  p_offset integer default 0
)
returns table(
  user_id uuid,
  email text,
  full_name text,
  avatar_url text,
  admin_created_at timestamptz,
  is_active boolean,
  is_final_admin boolean,
  total_count bigint
)
language sql
security definer
set search_path=''
stable
as $function$
  select a.user_id,u.email,u.full_name,u.avatar_url,a.created_at,u.is_active,a.is_final_admin,
         count(*) over() as total_count
  from public.admins a
  join public.users u on u.id=a.user_id
  where (select public.is_safetag_admin())
    and (
      public.admin_has_permission('admins.view')
      or public.admin_has_permission('users.view')
    )
    and (
      nullif(trim(p_search),'') is null
      or u.full_name ilike '%'||trim(p_search)||'%'
      or u.email ilike '%'||trim(p_search)||'%'
      or a.user_id::text ilike '%'||trim(p_search)||'%'
    )
  order by a.created_at asc
  limit greatest(1,least(coalesce(p_limit,20),100))
  offset greatest(coalesce(p_offset,0),0);
$function$;

-- Retired legacy RPC exposes message contents based only on admin membership.
-- The active UI uses admin_list_message_sender_groups, which checks messages.view.
revoke all on function public.admin_list_message_groups(text,timestamptz,integer,integer) from public,anon,authenticated;

-- Audit records must be written by trusted server-side RPCs, not arbitrary
-- authenticated clients that can forge action names and metadata.
revoke all on function public.admin_log_action(text,text,text,text,jsonb) from public,anon,authenticated;
grant execute on function public.admin_log_action(text,text,text,text,jsonb) to service_role;

commit;
