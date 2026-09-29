create table if not exists public.qr_stickers (
  id uuid primary key default gen_random_uuid(),
  qr_token uuid not null unique default gen_random_uuid(),
  status text not null default 'available' check (status in ('available','reserved','delivered','registered','retired')),
  item_id uuid references public.items(id) on delete set null,
  user_id uuid references public.users(id) on delete set null,
  created_at timestamptz not null default now(),
  assigned_at timestamptz,
  registered_at timestamptz
);

alter table public.qr_stickers enable row level security;
revoke all on table public.qr_stickers from anon, authenticated;
grant all on table public.qr_stickers to service_role;
create index if not exists qr_stickers_status_idx on public.qr_stickers(status);
create index if not exists qr_stickers_item_id_idx on public.qr_stickers(item_id);

insert into public.qr_stickers (qr_token,status,item_id,user_id,registered_at)
select i.qr_token,'registered',i.id,i.user_id,i.created_at
from public.items i
where not exists (select 1 from public.qr_stickers s where s.qr_token=i.qr_token);

insert into public.qr_stickers (status) select 'available' from generate_series(1,1000);

create or replace function public.get_public_qr_sticker_status(p_qr_token uuid)
returns text language sql security definer set search_path='' stable as $$
  select s.status from public.qr_stickers s where s.qr_token=p_qr_token limit 1;
$$;
revoke all on function public.get_public_qr_sticker_status(uuid) from public, anon, authenticated;
grant execute on function public.get_public_qr_sticker_status(uuid) to anon, authenticated;

create or replace function public.register_item_with_sticker(
  p_qr_token uuid,p_name text,p_description text,p_category text,p_color text,p_image_url text)
returns public.items language plpgsql security definer set search_path='' as $$
declare
  current_user_id uuid := auth.uid();
  current_count bigint;
  current_limit integer;
  result public.items;
  sticker public.qr_stickers;
begin
  if current_user_id is null then raise exception 'Not authenticated'; end if;
  if p_qr_token is null then raise exception 'QR_STICKER_REQUIRED'; end if;
  if not public.is_service_feature_write_allowed('item_create') then raise exception 'SERVICE_FEATURE_DISABLED:item_create'; end if;
  if not public.is_service_feature_write_allowed('qr_manage') then raise exception 'SERVICE_FEATURE_DISABLED:qr_manage'; end if;
  perform pg_advisory_xact_lock(hashtextextended(current_user_id::text,0));
  select item_limit into current_limit from public.users where id=current_user_id for update;
  if current_limit is null then raise exception 'User profile not found'; end if;
  select count(*) into current_count from public.items where user_id=current_user_id;
  if current_count >= current_limit then raise exception 'ITEM_LIMIT_REACHED:%', current_limit; end if;
  select * into sticker from public.qr_stickers where qr_token=p_qr_token for update;
  if sticker.id is null then raise exception 'QR_STICKER_NOT_FOUND'; end if;
  if sticker.status not in ('available','delivered') then raise exception 'QR_STICKER_ALREADY_REGISTERED'; end if;
  insert into public.items (user_id,name,description,category,color,image_url,qr_token,qr_active,qr_design)
  values (current_user_id,p_name,nullif(p_description,''),p_category,nullif(p_color,''),p_image_url,p_qr_token,true,'basic')
  returning * into result;
  update public.qr_stickers set status='registered',item_id=result.id,user_id=current_user_id,registered_at=now(),assigned_at=coalesce(assigned_at,now()) where id=sticker.id;
  return result;
end;
$$;
revoke all on function public.register_item_with_sticker(uuid,text,text,text,text,text) from public, anon;
grant execute on function public.register_item_with_sticker(uuid,text,text,text,text,text) to authenticated;

create or replace function public.create_item_with_limit(p_name text,p_description text,p_category text,p_color text,p_image_url text,p_qr_design text)
returns public.items language plpgsql security definer set search_path='' as $$
begin raise exception 'QR_STICKER_REQUIRED'; end;
$$;
revoke all on function public.create_item_with_limit(text,text,text,text,text,text) from public, anon, authenticated;
