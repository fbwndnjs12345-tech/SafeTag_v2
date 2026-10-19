import { useEffect, useState, type ReactNode } from "react"
import { useLocation } from "wouter"
import { Skeleton } from "@/components/ui/skeleton"
import { supabase } from "@/lib/supabase"
import MaintenancePage from "@/pages/maintenance"

interface MaintenanceState { enabled: boolean; allow_qr: boolean; allow_admin_login: boolean; admin_access: boolean }
const DEFAULT_STATE: MaintenanceState = { enabled: false, allow_qr: true, allow_admin_login: false, admin_access: false }
const MAINTENANCE_CHECK_TIMEOUT_MS = 3000
const isPublicQrPath = (pathname: string) => /^\/scan\/[^/]+(?:\/contact)?\/?$/.test(pathname)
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
      const timeout = new Promise<null>((resolve) => { timeoutId = setTimeout(() => resolve(null), MAINTENANCE_CHECK_TIMEOUT_MS) })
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
    return () => { mounted = false; if (timeoutId) clearTimeout(timeoutId) }
  }, [location])
  if (!checked || !state) return <main role="status" aria-label="SafeTag를 불러오는 중" className="st-loading-screen min-h-[100dvh] bg-background px-4 py-8 sm:px-8"><span className="sr-only">SafeTag를 불러오는 중입니다.</span><div className="mx-auto max-w-5xl space-y-7"><div className="flex items-center gap-3 border-b border-border/70 pb-5"><Skeleton className="h-10 w-10 rounded-xl" /><Skeleton className="h-4 w-28" /></div><Skeleton className="h-8 w-52 max-w-[75%]" /><Skeleton className="h-4 w-72 max-w-full" /><div className="grid grid-cols-2 gap-3 sm:grid-cols-4">{Array.from({length:4},(_,i)=><Skeleton key={i} className="h-28 rounded-xl" />)}</div><Skeleton className="h-56 w-full rounded-xl" /></div></main>
  if (!state.enabled) return <>{children}</>
  const allowed = state.admin_access || isMaintenancePath(location) || isAuthCallbackPath(location) || (state.allow_qr && isPublicQrPath(location))
  if (allowed) return <>{children}</>
  return <MaintenancePage />
}
