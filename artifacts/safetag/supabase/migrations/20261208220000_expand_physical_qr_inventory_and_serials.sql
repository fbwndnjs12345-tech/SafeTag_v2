begin;

alter table public.qr_stickers drop constraint if exists qr_stickers_product_type_check;
alter table public.qr_stickers add constraint qr_stickers_product_type_check
  check (product_type in ('sticker','png','keyring','luggage','b2b'));

create sequence if not exists public.qr_sticker_serial_seq;
alter table public.qr_stickers add column if not exists serial_code text;

with numbered as (
  select id,row_number() over(order by created_at,id) as n
  from public.qr_stickers where serial_code is null
)
update public.qr_stickers s
set serial_code='ST-KR-'||lpad(numbered.n::text,6,'0')
from numbered where numbered.id=s.id;

select setval('public.qr_sticker_serial_seq',
  greatest(coalesce((select max(substring(serial_code from 7)::bigint) from public.qr_stickers where serial_code ~ '^ST-KR-[0-9]{6}$'),0),1),
  true);

alter table public.qr_stickers alter column serial_code set not null;
create unique index if not exists qr_stickers_serial_code_unique on public.qr_stickers(serial_code);

create or replace function public.admin_generate_qr_stickers(
  p_count integer,
  p_product_type text,
  p_organization_id uuid default null
)
returns integer
language plpgsql
security definer
set search_path=''
as $function$
declare
  v_uid uuid:=auth.uid();
  v_count integer:=least(greatest(coalesce(p_count,0),0),500);
  v_index integer;
  v_serial text;
begin
  if not public.admin_has_permission('qr.manage') then raise exception 'Not authorized'; end if;
  if v_count<1 then raise exception 'INVALID_COUNT'; end if;
  if p_product_type not in ('sticker','png','keyring','luggage','b2b') then raise exception 'INVALID_PRODUCT_TYPE'; end if;
  if p_organization_id is not null and not exists(
    select 1 from public.organizations where id=p_organization_id and status='active'
  ) then raise exception 'ORGANIZATION_NOT_FOUND'; end if;
  if p_product_type='b2b' and p_organization_id is null then
    raise exception 'B2B_ORGANIZATION_REQUIRED';
  end if;

  for v_index in 1..v_count loop
    v_serial:='ST-KR-'||lpad(nextval('public.qr_sticker_serial_seq')::text,6,'0');
    insert into public.qr_stickers(status,product_type,organization_id,assigned_at,serial_code)
    values(
      case when p_organization_id is null then 'available' else 'delivered' end,
      p_product_type,p_organization_id,
      case when p_organization_id is null then null else now() end,
      v_serial
    );
  end loop;
  return v_count;
end;
$function$;

create or replace function public.admin_qr_stickers(
  p_page integer default 0,
  p_page_size integer default 25,
  p_search text default '',
  p_status text default ''
)
returns jsonb
language plpgsql
security definer
set search_path=''
stable
as $function$
declare
  v_uid uuid:=auth.uid();
  v_offset integer:=greatest(coalesce(p_page,0),0)*least(greatest(coalesce(p_page_size,25),1),100);
  v_size integer:=least(greatest(coalesce(p_page_size,25),1),100);
  v_search text:=lower(trim(coalesce(p_search,'')));
  v_status text:=trim(coalesce(p_status,''));
  v_total bigint;
  v_rows jsonb;
begin
  if not public.admin_has_permission('qr.view') then raise exception 'Not authorized'; end if;

  select count(*) into v_total
  from public.qr_stickers s
  left join public.items i on i.id=s.item_id
  left join public.users u on u.id=s.user_id
  left join public.organizations o on o.id=s.organization_id
  where (v_status='' or s.status=v_status)
    and (v_search='' or lower(s.qr_token::text) like '%'||v_search||'%'
      or lower(s.serial_code) like '%'||v_search||'%'
      or lower(coalesce(i.name,'')) like '%'||v_search||'%'
      or lower(coalesce(u.email,'')) like '%'||v_search||'%'
      or lower(coalesce(o.name,'')) like '%'||v_search||'%');

  select coalesce(jsonb_agg(to_jsonb(x) order by x.created_at desc),'[]'::jsonb) into v_rows
  from (
    select s.id,s.qr_token,s.serial_code,s.status,s.product_type,s.item_id,s.user_id,
      s.organization_id,s.organization_item_id,s.created_at,s.assigned_at,s.registered_at,
      s.asset_email_sent_at,i.name item_name,u.email user_email,u.full_name user_name,
      o.name organization_name
    from public.qr_stickers s
    left join public.items i on i.id=s.item_id
    left join public.users u on u.id=s.user_id
    left join public.organizations o on o.id=s.organization_id
    where (v_status='' or s.status=v_status)
      and (v_search='' or lower(s.qr_token::text) like '%'||v_search||'%'
        or lower(s.serial_code) like '%'||v_search||'%'
        or lower(coalesce(i.name,'')) like '%'||v_search||'%'
        or lower(coalesce(u.email,'')) like '%'||v_search||'%'
        or lower(coalesce(o.name,'')) like '%'||v_search||'%')
    order by s.created_at desc offset v_offset limit v_size
  ) x;
  return jsonb_build_object('rows',v_rows,'total',v_total);
end;
$function$;

create or replace function public.admin_get_qr_sticker(p_id uuid)
returns jsonb
language plpgsql
security definer
set search_path=''
stable
as $function$
declare v_row jsonb;
begin
  if not public.admin_has_permission('qr.view') then raise exception 'Not authorized'; end if;
  select to_jsonb(x) into v_row
  from (
    select s.id,s.qr_token,s.serial_code,s.status,s.product_type,s.item_id,s.user_id,
      s.organization_id,s.organization_item_id,s.created_at,s.assigned_at,s.registered_at,
      s.asset_email_sent_at,i.name item_name,u.email user_email,u.full_name user_name,
      o.name organization_name
    from public.qr_stickers s
    left join public.items i on i.id=s.item_id
    left join public.users u on u.id=s.user_id
    left join public.organizations o on o.id=s.organization_id
    where s.id=p_id limit 1
  ) x;
  return v_row;
end;
$function$;

revoke all on function public.admin_generate_qr_stickers(integer,text,uuid) from public,anon,authenticated;
grant execute on function public.admin_generate_qr_stickers(integer,text,uuid) to authenticated;
revoke all on function public.admin_qr_stickers(integer,integer,text,text) from public,anon,authenticated;
grant execute on function public.admin_qr_stickers(integer,integer,text,text) to authenticated;
revoke all on function public.admin_get_qr_sticker(uuid) from public,anon,authenticated;
grant execute on function public.admin_get_qr_sticker(uuid) to authenticated;

commit;
