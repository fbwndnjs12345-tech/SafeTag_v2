import { useEffect, useState, type ReactNode } from "react"
import { useLocation } from "wouter"
import { Loader2 } from "lucide-react"
import { useAdminAuth } from "@/hooks/use-admin-auth"
import { getServiceFeaturesState, type ServiceFeatureKey, type ServiceFeatureState } from "@/lib/service-features"
import ServiceUnavailable from "@/components/service-unavailable"

const DEFAULT_FEATURE: ServiceFeatureState = {
  feature_key: "user_settings",
  feature_name: "SafeTag 기능",
  enabled: true,
  maintenance_message: "현재 이 기능을 점검하고 있습니다. 잠시 후 다시 이용해주세요.",
  expected_recovery_at: null,
  updated_at: "",
}

function featureForPath(location: string): ServiceFeatureKey | null {
  const url = new URL(location, window.location.origin)
  const pathname = url.pathname
  if (pathname === "/signup" || pathname === "/email-signup") return "signup"
  if (pathname === "/dashboard/register") return "item_create"
  if (pathname === "/dashboard/messages") return "messages"
  if (pathname === "/dashboard/transfers") return "item_transfer"
  if (pathname === "/dashboard/settings") return "user_settings"
  if (pathname === "/contact") return "contact_report"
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
    void getServiceFeaturesState()
      .then((state) => {
        if (!mounted) return
        setFeature(state[activeKey] ?? { ...DEFAULT_FEATURE, feature_key: activeKey })
      })
      .catch(() => {
        if (!mounted) return
        setFeature({ ...DEFAULT_FEATURE, feature_key: activeKey })
      })
      .finally(() => {
        if (mounted) setChecked(true)
      })

    return () => { mounted = false }
  }, [activeKey, location])

  if (adminLoading && location.startsWith("/admin")) return <>{children}</>
  if (!activeKey || isAdmin) return <>{children}</>
  if (!checked || !feature) {
    return <div className="min-h-screen w-full flex items-center justify-center bg-background" aria-label="SafeTag 기능 상태 확인 중"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>
  }

  return feature.enabled ? <>{children}</> : <ServiceUnavailable feature={feature} />
}

function useAdminAuthOptional() {
  try {
    return useAdminAuth()
  } catch {
    return { isAdmin: false, loading: false }
  }
}
