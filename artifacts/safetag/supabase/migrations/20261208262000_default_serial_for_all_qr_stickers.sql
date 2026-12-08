begin;

alter table public.qr_stickers
  alter column serial_code set default ('ST-KR-'||lpad(nextval('public.qr_sticker_serial_seq')::text,6,'0'));

create or replace function public.admin_generate_qr_stickers(p_count integer)
returns integer
language plpgsql
security definer
set search_path=''
as $function$
begin
  return public.admin_generate_qr_stickers(p_count,'keyring',null);
end;
$function$;

revoke all on function public.admin_generate_qr_stickers(integer) from public,anon,authenticated;
grant execute on function public.admin_generate_qr_stickers(integer) to authenticated;

commit;
