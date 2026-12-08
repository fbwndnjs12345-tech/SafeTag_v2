begin;

-- Table privileges are separate from RLS. The live workspace dashboard was
-- failing with permission denied because authenticated had no SELECT grant
-- on organization_lost_found_items despite an appropriate row policy.
grant select on public.organizations to authenticated;
grant update (name,description,logo_url,settings,updated_at) on public.organizations to authenticated;

grant select on public.organization_members to authenticated;

grant select,insert on public.organization_invites to authenticated;

grant select,insert,update,delete on public.organization_locations to authenticated;

grant select,insert,update,delete on public.organization_lost_found_items to authenticated;

grant select,insert,update on public.organization_qr_codes to authenticated;

grant select on public.organization_return_requests to authenticated;

grant select,insert,update on public.organization_tasks to authenticated;

grant select on public.organization_audit_logs to authenticated;

commit;
