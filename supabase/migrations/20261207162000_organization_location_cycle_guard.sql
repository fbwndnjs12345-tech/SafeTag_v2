create or replace function private.prevent_organization_location_cycle()
returns trigger language plpgsql security definer set search_path=''
as $$
begin
 if new.parent_id is null then return new; end if;
 if new.parent_id=new.id then raise exception 'LOCATION_CYCLE_NOT_ALLOWED'; end if;
 if exists(
  with recursive descendants(id) as (
   select l.id from public.organization_locations l where l.parent_id=new.id and l.organization_id=new.organization_id
   union all
   select child.id from public.organization_locations child join descendants d on child.parent_id=d.id
    where child.organization_id=new.organization_id
  )
  select 1 from descendants where id=new.parent_id
 ) then raise exception 'LOCATION_CYCLE_NOT_ALLOWED'; end if;
 return new;
end $$;
revoke all on function private.prevent_organization_location_cycle() from public,anon,authenticated,service_role;
drop trigger if exists organization_location_prevent_cycle on public.organization_locations;
create trigger organization_location_prevent_cycle before insert or update of parent_id on public.organization_locations
for each row execute function private.prevent_organization_location_cycle();