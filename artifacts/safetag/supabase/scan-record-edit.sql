-- SafeTag — owner-only scan record detail editing.
-- Keeps location immutable from the dashboard edit flow while allowing the
-- item owner to edit the existing `note` and `created_at` fields.

create or replace function public.update_owned_scan_details(
  p_scan_id uuid,
  p_note text,
  p_created_at timestamptz
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if auth.uid() is null then raise exception 'UNAUTHENTICATED'; end if;
  if p_scan_id is null or p_created_at is null then raise exception 'INVALID_SCAN_DETAILS'; end if;
  if length(coalesce(p_note, '')) > 500 then raise exception 'NOTE_TOO_LONG'; end if;

  update public.scans s
  set note = nullif(trim(coalesce(p_note, '')), ''),
      created_at = p_created_at,
      updated_at = now()
  where s.id = p_scan_id
    and exists (
      select 1
      from public.items i
      where i.id = s.item_id
        and i.user_id = auth.uid()
    );

  if not found then raise exception 'SCAN_NOT_FOUND_OR_FORBIDDEN'; end if;
end;
$$;

revoke all on function public.update_owned_scan_details(uuid, text, timestamptz) from public;
grant execute on function public.update_owned_scan_details(uuid, text, timestamptz) to authenticated;
