-- SafeTag per-feature service controls.
-- This is intentionally separate from the global maintenance_mode in app_settings.

create table if not exists public.service_features (
  feature_key text primary key,
  feature_name text not null,
  enabled boolean not null default true,
  maintenance_message text not null,
  expected_recovery_at timestamptz,
  updated_at timestamptz not null default now(),
  updated_by uuid references public.users(id) on delete set null
);

alter table public.service_features enable row level security;

drop policy if exists "Anyone can read service feature state" on public.service_features;
create policy "Anyone can read service feature state"
  on public.service_features
  for select
  to anon, authenticated
  using (true);

revoke all on table public.service_features from public;
grant select on table public.service_features to anon, authenticated;

create table if not exists public.service_feature_change_log (
  id bigint generated always as identity primary key,
  feature_key text not null references public.service_features(feature_key) on delete cascade,
  previous_enabled boolean not null,
  new_enabled boolean not null,
  previous_message text not null,
  new_message text not null,
  previous_expected_recovery_at timestamptz,
  new_expected_recovery_at timestamptz,
  changed_by uuid references public.users(id) on delete set null,
  changed_at timestamptz not null default now()
);

alter table public.service_feature_change_log enable row level security;
revoke all on table public.service_feature_change_log from public, anon, authenticated;

insert into public.service_features (feature_key, feature_name, maintenance_message)
values
  ('signup', '회원가입', '현재 회원가입 기능을 점검하고 있습니다. 잠시 후 다시 이용해주세요.'),
  ('login_email', '이메일 로그인', '현재 이메일 로그인 기능을 점검하고 있습니다. 잠시 후 다시 이용해주세요.'),
  ('login_google', 'Google 로그인', '현재 Google 로그인 기능을 점검하고 있습니다. 잠시 후 다시 이용해주세요.'),
  ('login_kakao', 'Kakao 로그인', '현재 Kakao 로그인 기능을 점검하고 있습니다. 잠시 후 다시 이용해주세요.'),
  ('login_naver', 'Naver 로그인', '현재 Naver 로그인 기능을 점검하고 있습니다. 잠시 후 다시 이용해주세요.'),
  ('item_create', '물건 등록', '현재 물건 등록 기능을 점검하고 있습니다. 잠시 후 다시 이용해주세요.'),
  ('item_update', '물건 수정', '현재 물건 수정 기능을 점검하고 있습니다. 잠시 후 다시 이용해주세요.'),
  ('item_delete', '물건 삭제', '현재 물건 삭제 기능을 점검하고 있습니다. 잠시 후 다시 이용해주세요.'),
  ('qr_manage', 'QR 생성 및 관리', '현재 QR 생성 및 관리 기능을 점검하고 있습니다. 잠시 후 다시 이용해주세요.'),
  ('qr_scan', 'QR 스캔', '현재 QR 스캔 기능을 점검하고 있습니다. 잠시 후 다시 이용해주세요.'),
  ('messages', '메시지', '현재 메시지 기능을 점검하고 있습니다. 잠시 후 다시 이용해주세요.'),
  ('item_transfer', '물품 공유 및 양도', '현재 물품 공유 및 양도 기능을 점검하고 있습니다. 잠시 후 다시 이용해주세요.'),
  ('profile_update', '프로필 수정', '현재 프로필 수정 기능을 점검하고 있습니다. 잠시 후 다시 이용해주세요.'),
  ('user_settings', '사용자 설정', '현재 사용자 설정 기능을 점검하고 있습니다. 잠시 후 다시 이용해주세요.'),
  ('contact_report', '문의 및 신고', '현재 문의 및 신고 기능을 점검하고 있습니다. 잠시 후 다시 이용해주세요.'),
  ('public_qr', '공개 QR 페이지', '현재 공개 QR 페이지를 점검하고 있습니다. 잠시 후 다시 이용해주세요.')
on conflict (feature_key) do nothing;

create or replace function public.is_service_feature_enabled(p_feature_key text)
returns boolean
language sql
security definer
stable
set search_path = ''
as $$
  select coalesce((select sf.enabled from public.service_features sf where sf.feature_key = p_feature_key), true);
$$;

create or replace function public.get_service_feature(p_feature_key text)
returns jsonb
language sql
security definer
stable
set search_path = ''
as $$
  select coalesce(
    (
      select jsonb_build_object(
        'feature_key', sf.feature_key,
        'feature_name', sf.feature_name,
        'enabled', sf.enabled,
        'maintenance_message', sf.maintenance_message,
        'expected_recovery_at', sf.expected_recovery_at,
        'updated_at', sf.updated_at
      )
      from public.service_features sf
      where sf.feature_key = p_feature_key
    ),
    jsonb_build_object(
      'feature_key', p_feature_key,
      'feature_name', p_feature_key,
      'enabled', true,
      'maintenance_message', '현재 이 기능을 점검하고 있습니다. 잠시 후 다시 이용해주세요.',
      'expected_recovery_at', null,
      'updated_at', now()
    )
  );
$$;

create or replace function public.get_service_features_state()
returns jsonb
language sql
security definer
stable
set search_path = ''
as $$
  select coalesce(
    jsonb_object_agg(
      sf.feature_key,
      jsonb_build_object(
        'feature_key', sf.feature_key,
        'feature_name', sf.feature_name,
        'enabled', sf.enabled,
        'maintenance_message', sf.maintenance_message,
        'expected_recovery_at', sf.expected_recovery_at,
        'updated_at', sf.updated_at
      )
    ),
    '{}'::jsonb
  )
  from public.service_features sf;
$$;

create or replace function public.admin_update_service_feature(
  p_feature_key text,
  p_enabled boolean,
  p_maintenance_message text,
  p_expected_recovery_at timestamptz default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  old_row public.service_features;
  new_row public.service_features;
  normalized_message text := btrim(coalesce(p_maintenance_message, ''));
begin
  if not public.is_safetag_final_admin() then
    raise exception 'Not authorized';
  end if;

  if p_feature_key is null or not exists (select 1 from public.service_features where feature_key = p_feature_key) then
    raise exception 'Unknown service feature';
  end if;

  if normalized_message = '' or length(normalized_message) > 5000 then
    raise exception 'Invalid service maintenance message';
  end if;

  select * into old_row from public.service_features where feature_key = p_feature_key for update;

  update public.service_features
  set enabled = coalesce(p_enabled, true),
      maintenance_message = normalized_message,
      expected_recovery_at = p_expected_recovery_at,
      updated_at = now(),
      updated_by = auth.uid()
  where feature_key = p_feature_key
  returning * into new_row;

  insert into public.service_feature_change_log (
    feature_key,
    previous_enabled,
    new_enabled,
    previous_message,
    new_message,
    previous_expected_recovery_at,
    new_expected_recovery_at,
    changed_by
  ) values (
    old_row.feature_key,
    old_row.enabled,
    new_row.enabled,
    old_row.maintenance_message,
    new_row.maintenance_message,
    old_row.expected_recovery_at,
    new_row.expected_recovery_at,
    auth.uid()
  );

  return public.get_service_feature(p_feature_key);
end;
$$;

revoke all on function public.is_service_feature_enabled(text) from public;
grant execute on function public.is_service_feature_enabled(text) to anon, authenticated;
revoke all on function public.get_service_feature(text) from public;
grant execute on function public.get_service_feature(text) to anon, authenticated;
revoke all on function public.get_service_features_state() from public;
grant execute on function public.get_service_features_state() to anon, authenticated;
revoke all on function public.admin_update_service_feature(text, boolean, text, timestamptz) from public, anon;
grant execute on function public.admin_update_service_feature(text, boolean, text, timestamptz) to authenticated;

-- Database-level enforcement for client/API/SDK bypass attempts.
create or replace function public.guard_service_feature_writes()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if public.is_safetag_admin() then
    if TG_OP = 'DELETE' then return old; else return new; end if;
  end if;

  if TG_TABLE_NAME = 'items' then
    if TG_OP = 'INSERT' then
      if not public.is_service_feature_enabled('item_create') then raise exception 'SERVICE_FEATURE_DISABLED:item_create'; end if;
    elsif TG_OP = 'DELETE' then
      if not public.is_service_feature_enabled('item_delete') then raise exception 'SERVICE_FEATURE_DISABLED:item_delete'; end if;
    elsif TG_OP = 'UPDATE' then
      if (new.qr_token is distinct from old.qr_token or new.qr_active is distinct from old.qr_active or new.qr_design is distinct from old.qr_design)
         and not public.is_service_feature_enabled('qr_manage') then
        raise exception 'SERVICE_FEATURE_DISABLED:qr_manage';
      end if;
      if (new.name is distinct from old.name or new.description is distinct from old.description or new.category is distinct from old.category or new.brand is distinct from old.brand or new.color is distinct from old.color or new.status is distinct from old.status or new.image_url is distinct from old.image_url)
         and new.user_id is not distinct from old.user_id
         and not public.is_service_feature_enabled('item_update') then
        raise exception 'SERVICE_FEATURE_DISABLED:item_update';
      end if;
    end if;
  elsif TG_TABLE_NAME = 'scans' and TG_OP = 'INSERT' then
    if not public.is_service_feature_enabled('qr_scan') then raise exception 'SERVICE_FEATURE_DISABLED:qr_scan'; end if;
  elsif TG_TABLE_NAME = 'messages' and TG_OP = 'INSERT' then
    if not public.is_service_feature_enabled('messages') then raise exception 'SERVICE_FEATURE_DISABLED:messages'; end if;
  elsif TG_TABLE_NAME = 'item_transfer_requests' then
    if not public.is_service_feature_enabled('item_transfer') then raise exception 'SERVICE_FEATURE_DISABLED:item_transfer'; end if;
  end if;

  if TG_OP = 'DELETE' then return old; else return new; end if;
end;
$$;

-- Keep trigger names stable so this migration is safe to re-run.
drop trigger if exists trg_service_feature_items on public.items;
create trigger trg_service_feature_items
before insert or update or delete on public.items
for each row execute function public.guard_service_feature_writes();

drop trigger if exists trg_service_feature_scans on public.scans;
create trigger trg_service_feature_scans
before insert on public.scans
for each row execute function public.guard_service_feature_writes();

drop trigger if exists trg_service_feature_messages on public.messages;
create trigger trg_service_feature_messages
before insert on public.messages
for each row execute function public.guard_service_feature_writes();

drop trigger if exists trg_service_feature_transfer_requests on public.item_transfer_requests;
create trigger trg_service_feature_transfer_requests
before insert or update or delete on public.item_transfer_requests
for each row execute function public.guard_service_feature_writes();

-- Block new account creation when signup is disabled. Existing users can still log in.
create or replace function public.guard_service_feature_auth_signup()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_service_feature_enabled('signup') then
    raise exception 'SERVICE_FEATURE_DISABLED:signup';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_service_feature_auth_signup on auth.users;
create trigger trg_service_feature_auth_signup
before insert on auth.users
for each row execute function public.guard_service_feature_auth_signup();

-- Public QR lookup must respect both the QR scan and public QR controls.
create or replace function public.get_public_item_by_qr_token(p_qr_token uuid)
returns table (
  id uuid,
  name text,
  description text,
  category text,
  status text,
  image_url text
)
language plpgsql
security definer
set search_path = public
stable
as $fn$
begin
  if not public.is_service_feature_enabled('qr_scan') or not public.is_service_feature_enabled('public_qr') then
    raise exception 'SERVICE_FEATURE_DISABLED:qr_scan';
  end if;

  return query
  select i.id, i.name, i.description, i.category, i.status, i.image_url
  from public.items i
  where i.qr_token = p_qr_token and i.qr_active = true;
end;
$fn$;

revoke all on function public.get_public_item_by_qr_token(uuid) from public;
grant execute on function public.get_public_item_by_qr_token(uuid) to anon, authenticated;
