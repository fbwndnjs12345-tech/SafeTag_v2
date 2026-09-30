import { useEffect, useState, type ReactNode } from "react"
import { useLocation } from "wouter"
import { Loader2 } from "lucide-react"
import { supabase } from "@/lib/supabase"
import MaintenancePage from "@/pages/maintenance"

interface MaintenanceState {
  enabled: boolean
  allow_qr: boolean
  allow_admin_login: boolean
  admin_access: boolean
}

const DEFAULT_STATE: MaintenanceState = { enabled: false, allow_qr: true, allow_admin_login: false, admin_access: false }
const MAINTENANCE_CHECK_TIMEOUT_MS = 3000

const isPublicQrPath = (pathname: string) => /^\/scan\/[^/]+(?:\/contact)?\/?$/.test(pathname)
const isAdminPath = (pathname: string) => pathname === "/admin" || pathname.startsWith("/admin/")
const isMaintenancePath = (pathname: string) => pathname === "/maintenance"
const isAuthCallbackPath = (pathname: string) => ["/auth/callback", "/verify-email", "/update-password", "/login", "/admin/login"].includes(pathname)

export default function MaintenanceGate({ children }: { children: ReactNode }) {
  const [location] = useLocation()
  const [state, setState] = useState<MaintenanceState | null>(null)
  const [checked, setChecked] = useState(false)

  useEffect(() => {
    let mounted = true
    let timeoutId: ReturnType<typeof setTimeout> | undefined

    const load = async () => {
      const timeout = new Promise<null>((resolve) => {
        timeoutId = setTimeout(() => resolve(null), MAINTENANCE_CHECK_TIMEOUT_MS)
      })

      try {
        const result = await Promise.race([supabase.rpc("get_maintenance_state"), timeout])
        if (!mounted) return

        if (!result) {
          console.error("Maintenance state check timed out")
          setState((current) => current ?? DEFAULT_STATE)
          return
        }

        const { data, error } = result
        if (error) {
          console.error("Failed to load maintenance state", error)
          setState((current) => current ?? DEFAULT_STATE)
        } else {
          setState((data as MaintenanceState | null) ?? DEFAULT_STATE)
        }
      } catch (error) {
        console.error("Failed to load maintenance state", error)
        if (mounted) setState((current) => current ?? DEFAULT_STATE)
      } finally {
        if (timeoutId) clearTimeout(timeoutId)
        if (mounted) setChecked(true)
      }
    }

    void load()
    return () => {
      mounted = false
      if (timeoutId) clearTimeout(timeoutId)
    }
  }, [location])

  if (!checked || !state) {
    return (
      <div className="min-h-screen w-full flex items-center justify-center bg-background" aria-label="SafeTag 불러오는 중">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    )
  }

  if (!state.enabled) return <>{children}</>

  const allowed = state.admin_access || isMaintenancePath(location) || isAuthCallbackPath(location) || (state.allow_qr && isPublicQrPath(location))
  if (allowed) return <>{children}</>

  return <MaintenancePage />
}
