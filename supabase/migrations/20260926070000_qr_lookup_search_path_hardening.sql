-- Harden the public QR lookup SECURITY DEFINER function against search_path hijacking.
-- Keep the function public because anonymous QR scans are a core SafeTag flow.

create or replace function public.get_public_item_by_qr_token(p_qr_token uuid)
returns table(id uuid,name text,description text,category text,status text,image_url text)
language plpgsql
security definer
set search_path = ''
stable
as $fn$
begin
  if not public.is_service_feature_enabled('qr_scan') or not public.is_service_feature_enabled('public_qr') then
    raise exception 'SERVICE_FEATURE_DISABLED:public_qr';
  end if;
  return query
  select i.id,i.name,i.description,i.category,i.status,i.image_url
  from public.items i
  where i.qr_token=p_qr_token and i.qr_active=true;
end;
$fn$;

revoke all on function public.get_public_item_by_qr_token(uuid) from public;
grant execute on function public.get_public_item_by_qr_token(uuid) to anon, authenticated;
