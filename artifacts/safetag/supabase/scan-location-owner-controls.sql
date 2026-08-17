-- Owner-only scan location edit/delete controls for the item scan map.
-- Applied to the connected SafeTag Supabase project.

create index if not exists scans_item_id_created_at_idx on public.scans (item_id, created_at desc);

drop policy if exists "Item owners can update scan locations" on public.scans;
create policy "Item owners can update scan locations"
on public.scans
for update
to authenticated
using (exists (select 1 from public.items where items.id = scans.item_id and items.user_id = auth.uid()))
with check (exists (select 1 from public.items where items.id = scans.item_id and items.user_id = auth.uid()));

drop policy if exists "Item owners can delete scans" on public.scans;
create policy "Item owners can delete scans"
on public.scans
for delete
to authenticated
using (exists (select 1 from public.items where items.id = scans.item_id and items.user_id = auth.uid()));

revoke update on public.scans from authenticated;
grant update (latitude, longitude, accuracy, location) on public.scans to authenticated;

create or replace function public.update_owned_scan_location(
  p_scan_id uuid,
  p_latitude double precision,
  p_longitude double precision,
  p_accuracy double precision,
  p_location text default null
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if auth.uid() is null then raise exception 'UNAUTHENTICATED'; end if;
  if p_latitude is null or p_longitude is null or p_latitude not between -90 and 90 or p_longitude not between -180 and 180 then raise exception 'INVALID_LOCATION'; end if;
  update public.scans s
  set latitude = p_latitude,
      longitude = p_longitude,
      accuracy = greatest(coalesce(p_accuracy, 0), 0),
      location = nullif(trim(coalesce(p_location, '')), ''),
      updated_at = now()
  where s.id = p_scan_id
    and exists (select 1 from public.items i where i.id = s.item_id and i.user_id = auth.uid());
  if not found then raise exception 'SCAN_NOT_FOUND_OR_FORBIDDEN'; end if;
end;
$$;

create or replace function public.delete_owned_scan(p_scan_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if auth.uid() is null then raise exception 'UNAUTHENTICATED'; end if;
  delete from public.scans s
  where s.id = p_scan_id
    and exists (select 1 from public.items i where i.id = s.item_id and i.user_id = auth.uid());
  if not found then raise exception 'SCAN_NOT_FOUND_OR_FORBIDDEN'; end if;
end;
$$;

revoke all on function public.update_owned_scan_location(uuid, double precision, double precision, double precision, text) from public;
grant execute on function public.update_owned_scan_location(uuid, double precision, double precision, double precision, text) to authenticated;
revoke all on function public.delete_owned_scan(uuid) from public;
grant execute on function public.delete_owned_scan(uuid) to authenticated;
