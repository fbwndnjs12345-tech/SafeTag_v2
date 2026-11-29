-- Preserve order/audit records while removing account-linked personal data.
-- These references previously blocked deletion for users who created announcements
-- or placed QR orders. Keep business records, but detach and redact the account data.

alter table public.admin_announcements
  alter column created_by drop not null;

alter table public.admin_announcements
  drop constraint if exists admin_announcements_created_by_fkey;

alter table public.admin_announcements
  add constraint admin_announcements_created_by_fkey
  foreign key (created_by) references public.users(id) on delete set null;

alter table public.qr_orders
  alter column user_id drop not null;

alter table public.qr_orders
  drop constraint if exists qr_orders_user_id_fkey;

alter table public.qr_orders
  add constraint qr_orders_user_id_fkey
  foreign key (user_id) references public.users(id) on delete set null;

create or replace function public.delete_current_user_account()
returns void
language plpgsql
security definer
set search_path = 'public', 'auth'
as $$
declare
  current_user_id uuid := auth.uid();
  deleted_auth_rows integer := 0;
begin
  if current_user_id is null then
    raise exception '로그인이 필요합니다.';
  end if;

  if public.is_safetag_final_admin() then
    raise exception 'FINAL_ADMIN_CANNOT_DELETE_ACCOUNT';
  end if;

  -- Preserve order IDs, quantities, payment amounts and lifecycle timestamps,
  -- but detach the account and redact contact/shipping/payment identifiers.
  update public.qr_orders
  set user_id = null,
      buyer_email = 'deleted+' || id::text || '@redacted.invalid',
      recipient_name = null,
      recipient_phone = null,
      postal_code = null,
      address = null,
      address_detail = null,
      payment_key = null,
      created_by = null,
      updated_at = now()
  where user_id = current_user_id;

  -- Announcements remain visible to their recipients without a deleted author.
  update public.admin_announcements
  set created_by = null
  where created_by = current_user_id;

  delete from public.admins where user_id = current_user_id;
  delete from public.users where id = current_user_id;
  delete from auth.users where id = current_user_id;
  get diagnostics deleted_auth_rows = row_count;

  if deleted_auth_rows = 0 then
    raise exception '계정을 찾을 수 없습니다.';
  end if;
end;
$$;
