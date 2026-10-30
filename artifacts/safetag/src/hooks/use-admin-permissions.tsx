import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react"
import { supabase } from "@/lib/supabase"
import { useAdminAuth } from "@/hooks/use-admin-auth"

export const ADMIN_PERMISSION_KEYS = ["dashboard.view","users.view","users.manage","items.view","items.manage","scans.view","scans.manage","messages.view","messages.manage","maintenance.view","maintenance.manage","settings.view","settings.manage","admins.view","admins.add","admins.remove","admins.permissions","admins.final","qr.view","qr.manage","orders.view","orders.manage","reports.view","reports.manage","audit.view"] as const
export type AdminPermission = (typeof ADMIN_PERMISSION_KEYS)[number]

const ADMIN_PERMISSION_DEPENDENCIES: Partial<Record<AdminPermission, AdminPermission>> = {
  "users.manage": "users.view",
  "items.manage": "items.view",
  "scans.manage": "scans.view",
  "messages.manage": "messages.view",
  "maintenance.manage": "maintenance.view",
  "settings.manage": "settings.view",
  "admins.add": "admins.view",
  "admins.remove": "admins.view",
  "admins.permissions": "admins.view",
  "admins.final": "admins.view",
  "qr.manage": "qr.view",
  "orders.manage": "orders.view",
  "reports.manage": "reports.view",
}

export function normalizeAdminPermissions(permissions: AdminPermission[]): AdminPermission[] {
  const selected = new Set(permissions)
  for (const [permission, dependency] of Object.entries(ADMIN_PERMISSION_DEPENDENCIES) as [AdminPermission, AdminPermission][]) {
    if (selected.has(permission) && !selected.has(dependency)) selected.delete(permission)
  }
  return ADMIN_PERMISSION_KEYS.filter((permission) => selected.has(permission))
}

export function getAdminPermissionDependency(permission: AdminPermission): AdminPermission | null {
  return ADMIN_PERMISSION_DEPENDENCIES[permission] ?? null
}

export const ADMIN_PERMISSION_LABELS: Record<AdminPermission, string> = {
  "dashboard.view": "대시보드 조회",
  "users.view": "사용자 조회", "users.manage": "사용자 관리/조치",
  "items.view": "물품 조회", "items.manage": "물품 관리/조치", "qr.view": "QR 스티커 조회", "qr.manage": "QR 스티커 관리",
  "scans.view": "스캔 기록 조회", "scans.manage": "스캔 기록 관리",
  "messages.view": "메시지 조회", "messages.manage": "메시지 관리/조치",
  "maintenance.view": "점검 상태 조회", "maintenance.manage": "점검 모드 변경",
  "settings.view": "관리자 설정 조회", "settings.manage": "관리자 설정 변경",
  "admins.view": "관리자 목록 조회", "admins.add": "관리자 추가", "admins.remove": "관리자 제거",
  "admins.permissions": "관리자 권한 변경", "admins.final": "최종 관리자 변경",
  "orders.view": "주문 조회", "orders.manage": "주문/배송 관리",
  "reports.view": "신고 조회", "reports.manage": "신고 처리",
  "audit.view": "운영 로그 조회",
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
  const { user, isAdmin, isFinalAdmin, loading: authLoading } = useAdminAuth()
  const [permissions, setPermissions] = useState<Set<AdminPermission>>(new Set())
  const [loading, setLoading] = useState(true)
  const isRoot = isFinalAdmin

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
      const rows = (data ?? []) as Array<{ permission_key: string }>
      const allowed = rows.map((row) => row.permission_key).filter((key): key is AdminPermission => (ADMIN_PERMISSION_KEYS as readonly string[]).includes(key))
      setPermissions(new Set(allowed))
    }
    setLoading(false)
  }

  useEffect(() => { if (!authLoading) void refresh() }, [authLoading, user?.id, isAdmin, isRoot, isFinalAdmin])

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
  const rows = (data ?? []) as Array<{ permission_key: string }>
  return rows.map((row) => row.permission_key).filter((key): key is AdminPermission => (ADMIN_PERMISSION_KEYS as readonly string[]).includes(key))
}

export async function setAdminPermissions(userId: string, permissions: AdminPermission[]) {
  const normalizedPermissions = normalizeAdminPermissions(permissions)
  const { error } = await supabase.rpc("admin_set_permissions", { p_user_id: userId, p_permissions: normalizedPermissions })
  if (error) throw new Error(error.message)
}
