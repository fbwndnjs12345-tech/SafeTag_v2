do $$ begin
 if not exists(select 1 from pg_constraint where conname='organization_return_location_org_fkey') then
  alter table public.organization_return_requests add constraint organization_return_location_org_fkey
   foreign key(location_id,organization_id) references public.organization_locations(id,organization_id);
 end if;
end $$;