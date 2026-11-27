-- Harden automatic QR item registration inputs and image ownership.
-- Keeps the existing RPC signature so deployed clients remain compatible.
create or replace function public.create_item_with_auto_qr(
  p_name text,
  p_description text default '',
  p_category text default 'other',
  p_brand text default '',
  p_color text default '',
  p_image_url text default null
)
returns public.items
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_token uuid;
  v_sticker_id uuid;
  v_item public.items;
  v_category text := coalesce(nullif(btrim(coalesce(p_category, '')), ''), 'other');
  v_image_path text;
begin
  if v_user_id is null then
    raise exception 'Not authenticated' using errcode = '28000';
  end if;

  if nullif(btrim(coalesce(p_name, '')), '') is null then
    raise exception 'ITEM_NAME_REQUIRED' using errcode = '22023';
  end if;
  if char_length(btrim(p_name)) > 50 then
    raise exception 'ITEM_NAME_TOO_LONG' using errcode = '22023';
  end if;
  if char_length(coalesce(p_description, '')) > 300 then
    raise exception 'ITEM_DESCRIPTION_TOO_LONG' using errcode = '22023';
  end if;
  if char_length(coalesce(p_brand, '')) > 50 then
    raise exception 'ITEM_BRAND_TOO_LONG' using errcode = '22023';
  end if;
  if char_length(coalesce(p_color, '')) > 20 then
    raise exception 'ITEM_COLOR_TOO_LONG' using errcode = '22023';
  end if;
  if v_category not in ('electronics','bag','clothing','accessories','keys','wallet','bicycle','pet','sports','other') then
    raise exception 'ITEM_CATEGORY_INVALID' using errcode = '22023';
  end if;

  -- A caller may only attach an existing object from their own item-images folder.
  -- This prevents arbitrary external URLs, cross-user image references, and dangling paths.
  if p_image_url is not null then
    if p_image_url !~ '^https?://[^/]+/storage/v1/object/public/item-images/[0-9a-fA-F-]{36}/[A-Za-z0-9._-]+$' then
      raise exception 'ITEM_IMAGE_URL_INVALID' using errcode = '22023';
    end if;
    v_image_path := substring(
      p_image_url from '^https?://[^/]+/storage/v1/object/public/item-images/([0-9a-fA-F-]{36}/[A-Za-z0-9._-]+)$'
    );
    if split_part(v_image_path, '/', 1) <> v_user_id::text then
      raise exception 'ITEM_IMAGE_NOT_OWNED' using errcode = '42501';
    end if;
    if not exists (
      select 1
      from storage.objects o
      where o.bucket_id = 'item-images'
        and o.name = v_image_path
        and o.owner_id = v_user_id::text
    ) then
      raise exception 'ITEM_IMAGE_NOT_FOUND_OR_NOT_OWNED' using errcode = '42501';
    end if;
  end if;

  if not public.is_service_feature_write_allowed('item_create', v_user_id) then
    raise exception 'SERVICE_FEATURE_DISABLED:item_create';
  end if;
  if not public.is_service_feature_write_allowed('qr_manage', v_user_id) then
    raise exception 'SERVICE_FEATURE_DISABLED:qr_manage';
  end if;

  insert into public.users (id, email)
  select au.id, coalesce(au.email, '')
  from auth.users au
  where au.id = v_user_id
  on conflict (id) do nothing;

  insert into public.qr_stickers (
    status, user_id, product_type, assigned_at, registered_at
  )
  values ('registered', v_user_id, 'png', now(), now())
  returning id, qr_token into v_sticker_id, v_token;

  insert into public.items (
    user_id, name, description, category, brand, color,
    image_url, qr_token, qr_active, qr_design
  )
  values (
    v_user_id,
    btrim(p_name),
    nullif(btrim(coalesce(p_description, '')), ''),
    v_category,
    nullif(btrim(coalesce(p_brand, '')), ''),
    nullif(btrim(coalesce(p_color, '')), ''),
    p_image_url,
    v_token,
    true,
    'basic'
  )
  returning * into v_item;

  update public.qr_stickers
  set item_id = v_item.id,
      registered_at = now()
  where id = v_sticker_id;

  return v_item;
end;
$$;

revoke all on function public.create_item_with_auto_qr(text,text,text,text,text,text) from public, anon;
grant execute on function public.create_item_with_auto_qr(text,text,text,text,text,text) to authenticated;
