-- Record every authenticated administrator change to QR inventory.
-- The trigger keeps the audit write in the same transaction as the QR mutation.
create or replace function public.audit_admin_qr_sticker_change()
returns trigger
language plpgsql
security definer
set search_path=''
as $$
declare
  v_action text;
  v_summary text;
  v_target_id text;
  v_metadata jsonb;
begin
  if (select auth.uid()) is null or not public.is_safetag_admin() then
    if tg_op = 'DELETE' then return old; end if;
    return new;
  end if;

  if tg_op = 'INSERT' then
    v_action := 'qr.asset.create';
    v_summary := 'QR 자산을 생성했습니다.';
    v_target_id := new.id::text;
    v_metadata := jsonb_build_object('status', new.status, 'product_type', new.product_type);
    insert into public.admin_audit_logs(actor_id, action, target_type, target_id, summary, metadata)
    values ((select auth.uid()), v_action, 'qr_sticker', v_target_id, v_summary, v_metadata);
    return new;
  end if;

  if tg_op = 'UPDATE' then
    if old.qr_token is distinct from new.qr_token then
      v_action := 'qr.token.rotate';
      v_summary := 'QR 토큰을 재발급했습니다.';
    elsif old.status is distinct from new.status then
      v_action := 'qr.status.change';
      v_summary := 'QR 자산 상태를 변경했습니다.';
    elsif old.user_id is distinct from new.user_id then
      v_action := 'qr.owner.assign';
      v_summary := 'QR 자산의 사용자 배정을 변경했습니다.';
    elsif old.product_type is distinct from new.product_type then
      v_action := 'qr.product.change';
      v_summary := 'QR 자산 상품 유형을 변경했습니다.';
    else
      return new;
    end if;

    v_target_id := new.id::text;
    v_metadata := jsonb_build_object(
      'old_status', old.status,
      'new_status', new.status,
      'owner_changed', old.user_id is distinct from new.user_id,
      'product_type_changed', old.product_type is distinct from new.product_type,
      'token_rotated', old.qr_token is distinct from new.qr_token
    );

    insert into public.admin_audit_logs(actor_id, action, target_type, target_id, summary, metadata)
    values ((select auth.uid()), v_action, 'qr_sticker', v_target_id, v_summary, v_metadata);
    return new;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_audit_admin_qr_sticker_change on public.qr_stickers;
create trigger trg_audit_admin_qr_sticker_change
after insert or update on public.qr_stickers
for each row execute function public.audit_admin_qr_sticker_change();

revoke all on function public.audit_admin_qr_sticker_change() from public, anon, authenticated;
