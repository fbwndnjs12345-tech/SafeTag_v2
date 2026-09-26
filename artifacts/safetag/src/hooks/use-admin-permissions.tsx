import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react"
import { supabase } from "@/lib/supabase"
import { useAdminAuth } from "@/hooks/use-admin-auth"

export const ADMIN_PERMISSION_KEYS = ["dashboard","users","items","scans","messages","maintenance","settings","admins"] as const
export type AdminPermission = (typeof ADMIN_PERMISSION_KEYS)[number]

export const ADMIN_PERMISSION_LABELS: Record<AdminPermission, string> = {
  dashboard: "대시보드",
  users: "사용자 관리",
  items: "물품 관리",
  scans: "스캔 기록",
  messages: "메시지 관리",
  maintenance: "서비스 점검",
  settings: "관리자 설정",
  admins: "관리자 관리",
}

interface AdminPermissionContextValue {
  permissions: Set<AdminPermission>
  loading: boolean
  isRoot: boolean
  hasPermission: (permission: AdminPermission) => boolean
  refresh: () => Promise<void>
}

const Context = createContext<AdminPermissionContextValue | null>(null)

export function AdminPermissionProvider({ children }: { children: ReactNode }) {
  const { user, isAdmin, loading: authLoading } = useAdminAuth()
  const [permissions, setPermissions] = useState<Set<AdminPermission>>(new Set())
  const [loading, setLoading] = useState(true)
  const isRoot = user?.id === "35d265d9-12e6-497c-bf5d-4ef389a94bfb"

  const refresh = async () => {
    if (!user || !isAdmin) {
      setPermissions(new Set())
      setLoading(false)
      return
    }
    if (isRoot) {
      setPermissions(new Set(ADMIN_PERMISSION_KEYS))
      setLoading(false)
      return
    }
    setLoading(true)
    const { data, error } = await supabase.rpc("admin_get_my_permissions")
    if (error) {
      console.error("Failed to load admin permissions", error)
      setPermissions(new Set())
    } else {
      setPermissions(new Set((data ?? []).map((row: { permission_key: string }) => row.permission_key).filter((key): key is AdminPermission => (ADMIN_PERMISSION_KEYS as readonly string[]).includes(key))))
    }
    setLoading(false)
  }

  useEffect(() => { if (!authLoading) void refresh() }, [authLoading, user?.id, isAdmin, isRoot])

  const value = useMemo(() => ({
    permissions,
    loading: authLoading || loading,
    isRoot,
    hasPermission: (permission: AdminPermission) => isRoot || permissions.has(permission),
    refresh,
  }), [permissions, loading, authLoading, isRoot])

  return <Context.Provider value={value}>{children}</Context.Provider>
}

export function useAdminPermissions() {
  const context = useContext(Context)
  if (!context) throw new Error("useAdminPermissions must be used within AdminPermissionProvider")
  return context
}

export async function getAdminPermissions(userId: string): Promise<AdminPermission[]> {
  const { data, error } = await supabase.rpc("admin_get_permissions", { p_user_id: userId })
  if (error) throw new Error(error.message)
  return (data ?? []).map((row: { permission_key: string }) => row.permission_key).filter((key): key is AdminPermission => (ADMIN_PERMISSION_KEYS as readonly string[]).includes(key))
}

export async function setAdminPermissions(userId: string, permissions: AdminPermission[]) {
  const { error } = await supabase.rpc("admin_set_permissions", { p_user_id: userId, p_permissions: permissions })
  if (error) throw new Error(error.message)
}
