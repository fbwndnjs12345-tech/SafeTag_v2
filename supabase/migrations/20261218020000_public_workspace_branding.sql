-- Include the configured organization brand in public organization QR payloads.
-- Only the public logo URL and validated theme color are exposed; no member or billing data.
begin;

create or replace function private.organization_scan_qr(p_token uuid)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_qr public.organization_qr_codes%rowtype;
  v_org public.organizations%rowtype;
  v_item public.organization_lost_found_items%rowtype;
  v_location public.organization_locations%rowtype;
  v_branding jsonb;
begin
  select * into v_qr
  from public.organization_qr_codes
  where token = p_token and status = 'active';
  if not found then raise exception 'QR_NOT_FOUND'; end if;

  select * into v_org
  from public.organizations
  where id = v_qr.organization_id and status = 'active';
  if not found then raise exception 'ORGANIZATION_NOT_AVAILABLE'; end if;

  v_branding := jsonb_build_object(
    'primaryColor',
    case
      when coalesce(v_org.branding->>'primaryColor', '') ~ '^#[0-9A-Fa-f]{6}$'
        then v_org.branding->>'primaryColor'
      else '#1769E8'
    end,
    'logoUrl',
    case
      when coalesce(v_org.branding->>'logoUrl', '') ~ '^https://[A-Za-z0-9-]+\\.supabase\\.co/storage/v1/object/public/organization-branding/'
        then v_org.branding->>'logoUrl'
      else null
    end
  );

  if v_qr.qr_type = 'item' then
    select * into v_item
    from public.organization_lost_found_items
    where id = v_qr.item_id and organization_id = v_qr.organization_id;
    if not found then raise exception 'ITEM_NOT_FOUND'; end if;

    return jsonb_build_object(
      'organization_id', v_org.id,
      'organization_name', v_org.name,
      'organization_type', v_org.organization_type,
      'branding', v_branding,
      'qr_type', 'item',
      'item', jsonb_build_object(
        'id', v_item.id,
        'title', v_item.title,
        'category', v_item.category,
        'description', v_item.description,
        'color', v_item.color,
        'status', v_item.status,
        'created_at', v_item.created_at
      )
    );
  end if;

  select * into v_location
  from public.organization_locations
  where id = v_qr.location_id
    and organization_id = v_qr.organization_id
    and is_active = true;
  if not found then raise exception 'LOCATION_NOT_FOUND'; end if;

  return jsonb_build_object(
    'organization_id', v_org.id,
    'organization_name', v_org.name,
    'organization_type', v_org.organization_type,
    'branding', v_branding,
    'qr_type', 'location',
    'location', jsonb_build_object(
      'id', v_location.id,
      'name', v_location.name,
      'location_type', v_location.location_type,
      'address', v_location.address,
      'description', v_location.description
    )
  );
end;
$function$;

commit;
