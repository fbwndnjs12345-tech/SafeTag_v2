-- Fix recursive RLS evaluation introduced by shared-item access policies.
create or replace function public.is_item_owner(p_item_id uuid, p_user_id uuid default auth.uid())
returns boolean language sql security definer stable set search_path = '' as $$
  select exists (select 1 from public.items i where i.id = p_item_id and i.user_id = p_user_id);
$$;

create or replace function public.is_item_member(p_item_id uuid, p_user_id uuid default auth.uid())
returns boolean language sql security definer stable set search_path = '' as $$
  select exists (select 1 from public.item_members m where m.item_id = p_item_id and m.user_id = p_user_id);
$$;

revoke all on function public.is_item_owner(uuid, uuid) from public;
revoke all on function public.is_item_owner(uuid, uuid) from anon;
grant execute on function public.is_item_owner(uuid, uuid) to authenticated;
revoke all on function public.is_item_member(uuid, uuid) from public;
revoke all on function public.is_item_member(uuid, uuid) from anon;
grant execute on function public.is_item_member(uuid, uuid) to authenticated;

drop policy if exists "Users can view own items" on public.items;
create policy "Users can view own items" on public.items for select to authenticated
using ((select auth.uid()) = user_id);

drop policy if exists "Shared users can view shared items" on public.items;
create policy "Shared users can view shared items" on public.items for select to authenticated
using (public.is_item_member(id, (select auth.uid())));

drop policy if exists "Users can view item members" on public.item_members;
create policy "Users can view item members" on public.item_members for select to authenticated
using ((select auth.uid()) = user_id or public.is_item_owner(item_id, (select auth.uid())));
