import { supabase } from "@/lib/supabase"

export type ServiceFeatureKey =
  | "signup"
  | "login_email"
  | "login_google"
  | "login_kakao"
  | "login_naver"
  | "item_create"
  | "item_update"
  | "item_delete"
  | "qr_manage"
  | "qr_scan"
  | "messages"
  | "item_transfer"
  | "profile_update"
  | "user_settings"
  | "contact_report"
  | "public_qr"

export interface ServiceFeatureState {
  feature_key: ServiceFeatureKey
  feature_name: string
  enabled: boolean
  maintenance_message: string
  expected_recovery_at: string | null
  updated_at: string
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

export async function assertServiceFeatureEnabled(key: ServiceFeatureKey): Promise<void> {
  const feature = await getServiceFeature(key)
  if (!feature?.enabled) {
    const error = new Error(feature?.maintenance_message || DEFAULT_SERVICE_FEATURE_MESSAGE)
    error.name = "ServiceFeatureDisabledError"
    throw error
  }
}
