import { supabase } from "@/lib/supabase"

export type ServiceFeatureKey = "signup" | "login_email" | "login_google" | "login_kakao" | "login_naver" | "item_create" | "item_update" | "item_delete" | "qr_manage" | "qr_scan" | "messages" | "item_transfer" | "profile_update" | "user_settings" | "contact_report" | "public_qr"
export type ServiceFeatureMode = "ON" | "READ_ONLY" | "OFF"

export interface ServiceFeatureState {
  feature_key: ServiceFeatureKey
  feature_name: string
  mode: ServiceFeatureMode
  enabled: boolean
  maintenance_message: string
  expected_recovery_at: string | null
  updated_at: string
}

export interface ServiceFeatureChangeLog {
  id: number
  feature_key: ServiceFeatureKey
  feature_name?: string
  user_id: string | null
  previous_mode: ServiceFeatureMode | null
  new_mode: ServiceFeatureMode
  reason: string | null
  changed_by: string | null
  changed_at: string
}

export const DEFAULT_SERVICE_FEATURE_MESSAGE = "현재 이 기능을 점검하고 있습니다.\n보다 안정적인 서비스를 제공하기 위해 현재 해당 기능을 점검하고 있습니다.\n잠시 후 다시 이용해주세요."

export async function getServiceFeaturesState(): Promise<Record<string, ServiceFeatureState>> {
  const { data, error } = await supabase.rpc("get_service_features_state")
  if (error) throw new Error(error.message)
  return (data ?? {}) as Record<string, ServiceFeatureState>
}

export async function getServiceFeature(key: ServiceFeatureKey): Promise<ServiceFeatureState> {
  const { data, error } = await supabase.rpc("get_service_feature", { p_feature_key: key })
  if (error) throw new Error(error.message)
  return data as ServiceFeatureState
}

export async function updateServiceFeature(key: ServiceFeatureKey, input: { mode: ServiceFeatureMode; message: string; expectedRecoveryAt: string | null; scheduleMode?: ServiceFeatureMode | null; scheduleStartAt?: string | null; scheduleEndAt?: string | null; scheduleMessage?: string | null; reason?: string | null }) {
  const { data, error } = await supabase.rpc("admin_update_service_feature", {
    p_feature_key: key,
    p_mode: input.mode,
    p_message: input.message,
    p_expected_recovery_at: input.expectedRecoveryAt,
    p_schedule_mode: input.scheduleMode ?? null,
    p_schedule_start_at: input.scheduleStartAt ?? null,
    p_schedule_end_at: input.scheduleEndAt ?? null,
    p_schedule_message: input.scheduleMessage ?? null,
    p_reason: input.reason ?? null,
  })
  if (error) throw new Error(error.message)
  return data as ServiceFeatureState
}

export async function getServiceFeatureChangeLog(limit = 30) {
  const { data, error } = await supabase.rpc("get_service_feature_change_log", { p_limit: limit })
  if (error) throw new Error(error.message)
  return (data ?? []) as ServiceFeatureChangeLog[]
}

export async function getUserServiceOverrides(userId: string) {
  const { data, error } = await supabase.rpc("get_user_service_overrides", { p_user_id: userId })
  if (error) throw new Error(error.message)
  return (data ?? []) as Array<{ feature_key: ServiceFeatureKey; feature_name: string; user_id: string; mode: ServiceFeatureMode; admin_reason: string | null; user_message: string | null; updated_at: string }>
}

export async function updateUserServiceOverride(userId: string, featureKey: ServiceFeatureKey, mode: ServiceFeatureMode, adminReason?: string | null, userMessage?: string | null) {
  const { data, error } = await supabase.rpc("admin_set_user_service_override", { p_user_id: userId, p_feature_key: featureKey, p_mode: mode, p_admin_reason: adminReason ?? null, p_user_message: userMessage ?? null })
  if (error) throw new Error(error.message)
  return data as ServiceFeatureState
}

export async function assertServiceFeatureEnabled(key: ServiceFeatureKey): Promise<void> {
  const feature = await getServiceFeature(key)
  if (feature.mode !== "ON") {
    const error = new Error(feature?.maintenance_message || DEFAULT_SERVICE_FEATURE_MESSAGE)
    error.name = "ServiceFeatureDisabledError"
    throw error
  }
}
