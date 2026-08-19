import { useEffect, useState, type ReactNode } from "react"
import { useLocation } from "wouter"
import { supabase } from "@/lib/supabase"
import MaintenancePage from "@/pages/maintenance"

interface MaintenanceState {
  enabled: boolean
  allow_qr: boolean
}

const isPublicQrPath = (pathname: string) => /^\/scan\/[^/]+(?:\/contact)?\/?$/.test(pathname)
const isAdminPath = (pathname: string) => pathname === "/admin" || pathname.startsWith("/admin/")
const isMaintenancePath = (pathname: string) => pathname === "/maintenance"
const isAuthCallbackPath = (pathname: string) => ["/verify-email", "/update-password"].includes(pathname)

export default function MaintenanceGate({ children }: { children: ReactNode }) {
  const [location] = useLocation()
  const [state, setState] = useState<MaintenanceState | null>(null)
  const [checked, setChecked] = useState(false)

  useEffect(() => {
    let mounted = true
    const load = async () => {
      try {
        const { data, error } = await supabase.rpc("get_maintenance_state")
        if (!mounted) return
        if (error) {
          console.error("Failed to load maintenance state", error)
          setState({ enabled: false, allow_qr: true })
        } else {
          setState((data as MaintenanceState | null) ?? { enabled: false, allow_qr: true })
        }
      } catch (error) {
        console.error("Failed to load maintenance state", error)
        if (mounted) setState({ enabled: false, allow_qr: true })
      } finally {
        if (mounted) setChecked(true)
      }
    }
    void load()
    return () => { mounted = false }
  }, [location])

  if (!checked || !state) return null
  if (!state.enabled) return <>{children}</>

  const allowed = isAdminPath(location) || isMaintenancePath(location) || isAuthCallbackPath(location) || (state.allow_qr && isPublicQrPath(location))
  if (allowed) return <>{children}</>

  return <MaintenancePage />
}
