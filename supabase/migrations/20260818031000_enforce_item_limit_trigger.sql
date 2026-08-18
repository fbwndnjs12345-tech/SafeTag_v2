create or replace function public.enforce_item_limit_before_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare current_count bigint; current_limit integer;
begin
  if new.user_id is null then raise exception 'User is required'; end if;
  perform pg_advisory_xact_lock(hashtextextended(new.user_id::text, 0));
  select item_limit into current_limit from public.users where id = new.user_id for update;
  if current_limit is null then raise exception 'User profile not found'; end if;
  select count(*) into current_count from public.items where user_id = new.user_id;
  if current_count >= current_limit then raise exception 'ITEM_LIMIT_REACHED:%', current_limit; end if;
  return new;
end;
$$;

revoke all on function public.enforce_item_limit_before_insert() from public;
revoke all on function public.enforce_item_limit_before_insert() from anon;
grant execute on function public.enforce_item_limit_before_insert() to authenticated;

drop trigger if exists trg_enforce_item_limit_before_insert on public.items;
create trigger trg_enforce_item_limit_before_insert
before insert on public.items
for each row execute function public.enforce_item_limit_before_insert();
