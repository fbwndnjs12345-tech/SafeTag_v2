-- Service control v2 was applied to the connected SafeTag Supabase project as:
-- service_feature_controls_v2
-- service_feature_schedule_restore
-- This repository migration documents the production schema extension and is intentionally idempotent.
alter table if exists public.service_features add column if not exists mode text not null default 'ON';
alter table if exists public.service_features add column if not exists schedule_id uuid;
alter table if exists public.service_features add column if not exists schedule_previous_mode text;
alter table if exists public.service_features add column if not exists schedule_mode text;
alter table if exists public.service_features add column if not exists schedule_start_at timestamptz;
alter table if exists public.service_features add column if not exists schedule_end_at timestamptz;
alter table if exists public.service_features add column if not exists schedule_message text;
alter table if exists public.service_features add column if not exists schedule_version bigint not null default 0;
create table if not exists public.service_feature_user_overrides (feature_key text references public.service_features(feature_key) on delete cascade,user_id uuid references public.users(id) on delete cascade,mode text not null,admin_reason text,user_message text,updated_at timestamptz not null default now(),updated_by uuid references public.users(id) on delete set null,primary key(feature_key,user_id));
create table if not exists public.service_feature_change_log (id bigint generated always as identity primary key,feature_key text not null,user_id uuid,previous_mode text,new_mode text not null,reason text,changed_by uuid,changed_at timestamptz not null default now());
