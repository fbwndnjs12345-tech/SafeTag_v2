-- Harden service-control admin RPCs and preserve the real pre-schedule state.

create or replace function public.admin_update_service_feature(
  p_feature_key text,
  p_mode text,
  p_message text default null,
  p_expected_recovery_at timestamptz default null,
  p_schedule_mode text default null,
  p_schedule_start_at timestamptz default null,
  p_schedule_end_at timestamptz default null,
  p_schedule_message text default null,
  p_reason text default null
)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $$
declare
  oldmode text;
begin
  if not public.is_safetag_final_admin() then raise exception 'Not authorized'; end if;
  if p_mode not in ('ON','READ_ONLY','OFF') then raise exception 'Invalid service feature mode'; end if;
  if p_schedule_mode is not null and p_schedule_mode not in ('ON','READ_ONLY','OFF') then raise exception 'Invalid scheduled mode'; end if;
  if p_schedule_start_at is not null and p_schedule_end_at is not null and p_schedule_end_at <= p_schedule_start_at then raise exception 'Invalid schedule window'; end if;
  if p_schedule_start_at is not null and p_schedule_start_at <= now() then raise exception 'Schedule start must be in the future'; end if;

  select mode into oldmode
  from public.service_features
  where feature_key = p_feature_key
  for update;

  if not found then raise exception 'Unknown service feature'; end if;

  update public.service_features
  set mode = p_mode,
      enabled = (p_mode = 'ON'),
      maintenance_message = coalesce(nullif(btrim(p_message), ''), maintenance_message),
      expected_recovery_at = p_expected_recovery_at,
      schedule_id = case when p_schedule_start_at is null then null else gen_random_uuid() end,
      schedule_previous_mode = case when p_schedule_start_at is null then null else oldmode end,
      schedule_mode = p_schedule_mode,
      schedule_start_at = p_schedule_start_at,
      schedule_end_at = p_schedule_end_at,
      schedule_message = p_schedule_message,
      schedule_version = schedule_version + 1,
      updated_at = now(),
      updated_by = auth.uid()
  where feature_key = p_feature_key;

  insert into public.service_feature_change_log(feature_key, previous_mode, new_mode, reason, changed_by)
  values(p_feature_key, oldmode, p_mode, p_reason, auth.uid());

  return public.get_service_feature(p_feature_key);
end;
$$;

create or replace function public.get_service_feature_change_log(p_limit integer default 30)
returns jsonb
language plpgsql
stable
security definer
set search_path to ''
as $$
begin
  if not public.is_safetag_admin() then raise exception 'Not authorized'; end if;
  return coalesce((
    select jsonb_agg(row_to_json(x) order by x.changed_at desc)
    from (
      select l.id,l.feature_key,l.user_id,l.previous_mode,l.new_mode,l.reason,l.changed_by,l.changed_at,sf.feature_name
      from public.service_feature_change_log l
      left join public.service_features sf on sf.feature_key = l.feature_key
      order by l.changed_at desc
      limit greatest(1, least(coalesce(p_limit,30),100))
    ) x
  ), '[]'::jsonb);
end;
$$;

create or replace function public.admin_set_user_service_override(
  p_user_id uuid,
  p_feature_key text,
  p_mode text,
  p_admin_reason text default null,
  p_user_message text default null
)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $$
declare oldmode text;
begin
  if not public.is_safetag_final_admin() then raise exception 'Not authorized'; end if;
  if not exists(select 1 from public.users where id = p_user_id) then raise exception 'User not found'; end if;
  if not exists(select 1 from public.service_features where feature_key = p_feature_key) then raise exception 'Unknown service feature'; end if;
  if p_mode not in ('ON','READ_ONLY','OFF') then raise exception 'Invalid service feature mode'; end if;

  select mode into oldmode
  from public.service_feature_user_overrides
  where user_id = p_user_id and feature_key = p_feature_key;

  insert into public.service_feature_user_overrides(feature_key,user_id,mode,admin_reason,user_message,updated_at,updated_by)
  values(p_feature_key,p_user_id,p_mode,nullif(btrim(p_admin_reason),''),nullif(btrim(p_user_message),''),now(),auth.uid())
  on conflict(feature_key,user_id) do update
    set mode=excluded.mode, admin_reason=excluded.admin_reason, user_message=excluded.user_message,
        updated_at=now(), updated_by=auth.uid();

  insert into public.service_feature_change_log(feature_key,user_id,previous_mode,new_mode,reason,changed_by)
  values(p_feature_key,p_user_id,oldmode,p_mode,p_admin_reason,auth.uid());

  return public.get_effective_service_feature(p_feature_key,p_user_id);
end;
$$;
