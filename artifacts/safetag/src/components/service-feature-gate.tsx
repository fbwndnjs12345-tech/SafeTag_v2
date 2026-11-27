import { useEffect, useState, type ReactNode } from "react"
import { useLocation } from "wouter"
import { SafeTagLoadingAnimation } from "@/components/ui/safetag-loading-animation"
import { useAdminAuth } from "@/hooks/use-admin-auth"
import { getServiceFeaturesState, type ServiceFeatureKey, type ServiceFeatureState } from "@/lib/service-features"
import ServiceUnavailable from "@/components/service-unavailable"

const DEFAULT_FEATURE: ServiceFeatureState = { feature_key: "user_settings", feature_name: "SafeTag 기능", mode: "ON", enabled: true, maintenance_message: "현재 이 기능을 점검하고 있습니다. 잠시 후 다시 이용해주세요.", expected_recovery_at: null, updated_at: "" }

function featureForPath(location: string): ServiceFeatureKey | null {
  const url = new URL(location, window.location.origin)
  const pathname = url.pathname
  if (pathname === "/signup" || pathname === "/email-signup") return "signup"
  if (pathname === "/dashboard/register") return "item_create"
  if (pathname === "/dashboard/messages") return "messages"
  if (pathname === "/dashboard/transfers") return "item_transfer"
  if (pathname === "/dashboard/settings") return "user_settings"
  if (pathname === "/dashboard/items" && url.searchParams.get("view") === "qr") return "qr_manage"
  if (pathname === "/dashboard/items" && url.searchParams.get("view") === "scans") return "item_update"
  if (pathname === "/dashboard/items" && url.searchParams.get("view") === "scan-edit") return "item_update"
  if (pathname === "/support") return "contact_report"
  if (/^\/dashboard\/items\/[^/]+\/scans\/[^/]+\/edit\/?$/.test(pathname)) return "item_update"
  if (/^\/dashboard\/items\/[^/]+\/scans\/?$/.test(pathname)) return "item_update"
  if (pathname === "/dashboard/items" && url.searchParams.has("edit")) return "item_update"
  if (/^\/scan\/[^/]+\/contact\/?$/.test(pathname)) return "messages"
  if (/^\/scan\/[^/]+\/?$/.test(pathname)) return "qr_scan"
  if (/^\/dashboard\/items\/[^/]+\/qr\/?$/.test(pathname)) return "qr_manage"
  return null
}

export default function ServiceFeatureGate({ children, featureKey }: { children: ReactNode; featureKey?: ServiceFeatureKey }) {
  const [location] = useLocation()
  const { isAdmin, loading: adminLoading } = useAdminAuthOptional()
  const [feature, setFeature] = useState<ServiceFeatureState | null>(null)
  const [checked, setChecked] = useState(false)
  const activeKey = featureKey ?? featureForPath(location)

  useEffect(() => {
    let mounted = true
    if (!activeKey) {
      setFeature(null)
      setChecked(true)
      return () => { mounted = false }
    }
    setChecked(false)
    let timeoutId: ReturnType<typeof setTimeout> | undefined
    const timeout = new Promise<never>((_, reject) => {
      timeoutId = window.setTimeout(() => reject(new Error("서비스 상태 확인 시간 초과")), 8000)
    })
    void Promise.race([getServiceFeaturesState(), timeout])
      .then(state => { if (mounted) setFeature(state[activeKey] ?? { ...DEFAULT_FEATURE, feature_key: activeKey }) })
      .catch((error) => {
        console.error("Service feature check failed; using safe default", error)
        if (mounted) setFeature({ ...DEFAULT_FEATURE, feature_key: activeKey })
      })
      .finally(() => {
        if (timeoutId) window.clearTimeout(timeoutId)
        if (mounted) setChecked(true)
      })
    return () => { mounted = false }
  }, [activeKey, location])

  if (adminLoading && location.startsWith("/admin")) return <>{children}</>
  if (!activeKey || isAdmin) return <>{children}</>
  if (!checked || !feature) return <SafeTagLoadingAnimation variant="overlay" size="lg" label="SafeTag 기능 상태를 확인하는 중" />
  if (feature.mode === "OFF") return <ServiceUnavailable feature={feature} />
  return <>{children}</>
}

function useAdminAuthOptional() { try { return useAdminAuth() } catch { return { isAdmin: false, loading: false } } }
