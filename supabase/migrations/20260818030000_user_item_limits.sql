alter table public.users add column if not exists item_limit integer not null default 5;
alter table public.users drop constraint if exists users_item_limit_check;
alter table public.users add constraint users_item_limit_check check (item_limit between 1 and 1000);

create or replace function public.get_my_item_quota()
returns table (item_count bigint, item_limit integer)
language sql
security invoker
set search_path = ''
as $$
  select count(i.id)::bigint, u.item_limit
  from public.users u
  left join public.items i on i.user_id = u.id
  where u.id = auth.uid()
  group by u.item_limit;
$$;

revoke all on function public.get_my_item_quota() from public;
revoke all on function public.get_my_item_quota() from anon;
grant execute on function public.get_my_item_quota() to authenticated;

create or replace function public.admin_update_user_item_limit(p_user_id uuid, p_item_limit integer)
returns public.users
language plpgsql
security definer
set search_path = ''
as $$
declare result public.users;
begin
  if not public.is_safetag_admin() then raise exception 'Not authorized'; end if;
  if p_user_id is null or p_item_limit is null or p_item_limit < 1 or p_item_limit > 1000 or p_item_limit <> trunc(p_item_limit) then
    raise exception 'Invalid item limit';
  end if;
  update public.users set item_limit = p_item_limit, updated_at = now() where id = p_user_id returning * into result;
  if result.id is null then raise exception 'User not found'; end if;
  return result;
end;
$$;

revoke all on function public.admin_update_user_item_limit(uuid, integer) from public;
revoke all on function public.admin_update_user_item_limit(uuid, integer) from anon;
grant execute on function public.admin_update_user_item_limit(uuid, integer) to authenticated;

create or replace function public.create_item_with_limit(
  p_name text,
  p_description text,
  p_category text,
  p_color text,
  p_image_url text,
  p_qr_design text
)
returns public.items
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := auth.uid();
  current_count bigint;
  current_limit integer;
  result public.items;
begin
  if current_user_id is null then raise exception 'Not authenticated'; end if;
  perform pg_advisory_xact_lock(hashtextextended(current_user_id::text, 0));
  select item_limit into current_limit from public.users where id = current_user_id for update;
  if current_limit is null then raise exception 'User profile not found'; end if;
  select count(*) into current_count from public.items where user_id = current_user_id;
  if current_count >= current_limit then raise exception 'ITEM_LIMIT_REACHED:%', current_limit; end if;
  insert into public.items (user_id, name, description, category, color, image_url, qr_design)
  values (current_user_id, p_name, nullif(p_description, ''), p_category, nullif(p_color, ''), p_image_url, p_qr_design)
  returning * into result;
  return result;
end;
$$;

revoke all on function public.create_item_with_limit(text,text,text,text,text,text) from public;
revoke all on function public.create_item_with_limit(text,text,text,text,text,text) from anon;
grant execute on function public.create_item_with_limit(text,text,text,text,text,text) to authenticated;
