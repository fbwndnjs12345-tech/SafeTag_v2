create or replace function public.protect_user_item_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.item_limit is distinct from old.item_limit and not public.is_safetag_admin() then
    new.item_limit := old.item_limit;
  end if;
  return new;
end;
$$;

revoke all on function public.protect_user_item_limit() from public;
revoke all on function public.protect_user_item_limit() from anon;
grant execute on function public.protect_user_item_limit() to authenticated;

drop trigger if exists trg_protect_user_item_limit on public.users;
create trigger trg_protect_user_item_limit
before update on public.users
for each row execute function public.protect_user_item_limit();
