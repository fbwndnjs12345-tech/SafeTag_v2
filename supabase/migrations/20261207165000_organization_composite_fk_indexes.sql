begin;
create index if not exists organization_qr_item_org_idx on public.organization_qr_codes(item_id,organization_id);
create index if not exists organization_qr_location_org_idx on public.organization_qr_codes(location_id,organization_id);
create index if not exists organization_return_item_org_idx on public.organization_return_requests(item_id,organization_id);
create index if not exists organization_tasks_item_org_idx on public.organization_tasks(item_id,organization_id);
commit;