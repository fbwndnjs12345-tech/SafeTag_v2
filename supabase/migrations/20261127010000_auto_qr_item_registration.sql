-- Allow every authenticated owner to register an item and receive a virtual QR asset immediately.
-- Physical sticker inventory remains reserved for shipped sticker orders.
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
begin
  if v_user_id is null then
    raise exception 'Not authenticated';
  end if;
  if nullif(btrim(coalesce(p_name, '')), '') is null then
    raise exception 'ITEM_NAME_REQUIRED';
  end if;
  if char_length(btrim(p_name)) > 50 then
    raise exception 'ITEM_NAME_TOO_LONG';
  end if;
  if not public.is_service_feature_write_allowed('item_create', v_user_id) then
    raise exception 'SERVICE_FEATURE_DISABLED:item_create';
  end if;
  if not public.is_service_feature_write_allowed('qr_manage', v_user_id) then
    raise exception 'SERVICE_FEATURE_DISABLED:qr_manage';
  end if;

  -- Ensure the authenticated user has a profile row before assigning the QR asset.
  insert into public.users (id, email)
  select au.id, coalesce(au.email, '')
  from auth.users au
  where au.id = v_user_id
  on conflict (id) do nothing;

  -- Generate and reserve a virtual QR asset in the same transaction.
  -- It is not a physical sticker and does not require an admin delivery/approval step.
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
    coalesce(nullif(btrim(coalesce(p_category, '')), ''), 'other'),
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
