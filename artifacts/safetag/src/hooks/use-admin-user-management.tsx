import { useCallback, useEffect, useState } from "react"
import { supabase } from "@/lib/supabase"
import type { AdminUser } from "@/hooks/use-admin-data"

export type AdminUserManagementRow = AdminUser & { avatar_url?: string | null; admin_membership?: boolean; item_limit?: number }
export type AdminUserStats = { itemCount: number; scanCount: number; receivedMessageCount: number; sentMessageCount: number; hasRecentActivity: boolean }
export type AdminUserSort = "newest" | "oldest" | "items_desc"

async function getAdminIdsForUsers(ids: string[]) {
  if (!ids.length) return new Set<string>()
  const result = await supabase.rpc("admin_list_admins", { p_search: "", p_limit: 100, p_offset: 0 })
  if (result.error) throw new Error(result.error.message)
  return new Set(((result.data ?? []) as Array<{ user_id: string }>).map((row) => row.user_id).filter((id) => ids.includes(id)))
}

export async function updateAdminUserItemLimit(userId: string, itemLimit: number) {
  const { data, error } = await supabase.rpc("admin_update_user_item_limit", { p_user_id: userId, p_item_limit: itemLimit })
  if (error) throw new Error(error.message)
  return data
}

export function useAdminUsersManagementPage(page: number, search: string, status = "", sort: AdminUserSort = "newest") {
  const [data, setData] = useState<AdminUserManagementRow[]>([]); const [total, setTotal] = useState(0); const [loading, setLoading] = useState(true); const [error, setError] = useState<Error | null>(null)
  const load = useCallback(async () => { try {
    setLoading(true); setError(null)
    if (sort === "items_desc") {
      const { data, error } = await supabase.rpc("admin_users_by_item_count", { p_page: page, p_page_size: 20, p_search: search.trim(), p_status: status })
      if (error) throw new Error(error.message)
      const result = data as { rows?: AdminUserManagementRow[]; total?: number } | null
      const users = result?.rows ?? []
      if (users.length) {
        const adminIds = await getAdminIdsForUsers(users.map(user => user.id))
        users.forEach(user => { user.admin_membership = adminIds.has(user.id) })
      }
      setData(users); setTotal(result?.total ?? 0)
      return
    }
    const from = page * 20; const to = from + 19
    let q = supabase.from("users").select("id,email,full_name,avatar_url,created_at,is_active,item_limit", { count: "exact" }).order("created_at", { ascending: sort === "oldest" }).range(from, to)
    const term = search.trim()
    if (term) { const escaped = term.replace(/[,()]/g, " "); const idMatch = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(term); const clauses = [`full_name.ilike.%${escaped}%`, `email.ilike.%${escaped}%`]; if (idMatch) clauses.push(`id.eq.${term}`); q = q.or(clauses.join(",")) }
    if (status === "active") q = q.eq("is_active", true)
    if (status === "inactive") q = q.eq("is_active", false)
    const { data: rows, count, error } = await q
    if (error) { setError(new Error(error.message)); setData([]); setTotal(0); setLoading(false); return }
    const users = (rows ?? []) as AdminUserManagementRow[]
    try {
      if (users.length) {
        const ids = users.map(user => user.id)
        const [{ data: itemRows, error: itemError }, adminIds] = await Promise.all([supabase.from("items").select("user_id").in("user_id", ids), getAdminIdsForUsers(ids)])
        if (itemError) throw new Error(itemError.message)
        const itemCounts = new Map<string, number>(); (itemRows ?? []).forEach(row => itemCounts.set(row.user_id, (itemCounts.get(row.user_id) ?? 0) + 1))
        users.forEach(user => { user.item_count = itemCounts.get(user.id) ?? 0; user.admin_membership = adminIds.has(user.id) })
      }
    } catch (error) { setError(error instanceof Error ? error : new Error("사용자 관련 정보를 불러오지 못했습니다.")); setData([]); setTotal(0); setLoading(false); return }
    setData(users); setTotal(count ?? 0); setLoading(false)
  } catch (loadError) { setError(loadError instanceof Error ? loadError : new Error("사용자 관리 데이터를 불러오지 못했습니다.")); } finally { setLoading(false); }
  }, [page, search, status, sort])
  useEffect(() => { void load() }, [load]); return { data, total, loading, error, reload: load }
}

export function useAdminUserProfile(userId: string) {
  const [profile, setProfile] = useState<AdminUserManagementRow | null>(null); const [loading, setLoading] = useState(true); const [error, setError] = useState<Error | null>(null)
  const load = useCallback(async () => { try {
    if (!userId) return
    setLoading(true); setError(null)
    const userResult = await supabase.from("users").select("id,email,full_name,avatar_url,created_at,is_active,item_limit").eq("id", userId).maybeSingle()
    if (userResult.error) { setError(new Error(userResult.error.message)); setProfile(null); setLoading(false); return }
    if (!userResult.data) { setError(new Error("사용자를 찾을 수 없습니다.")); setProfile(null); setLoading(false); return }
    try { const adminIds = await getAdminIdsForUsers([userId]); setProfile({ ...(userResult.data as AdminUser), admin_membership: adminIds.has(userId) }) } catch (error) { setError(error instanceof Error ? error : new Error("관리자 권한을 확인하지 못했습니다.")); setProfile(null) }
    setLoading(false)
  } catch (loadError) { setError(loadError instanceof Error ? loadError : new Error("사용자 관리 데이터를 불러오지 못했습니다.")); } finally { setLoading(false); }
  }, [userId])
  useEffect(() => { void load() }, [load]); return { profile, loading, error, reload: load }
}

export function useAdminUserStats(userId: string, createdAt?: string) {
  const [stats, setStats] = useState<AdminUserStats | null>(null); const [loading, setLoading] = useState(true); const [error, setError] = useState<Error | null>(null)
  const load = useCallback(async () => { try {
    if (!userId) return
    setLoading(true); setError(null)
    const itemResult = await supabase.from("items").select("id", { count: "exact" }).eq("user_id", userId)
    if (itemResult.error) { setError(new Error(itemResult.error.message)); setStats(null); setLoading(false); return }
    const itemIds = (itemResult.data ?? []).map(row => row.id); let scanCount = 0; let scanIds: string[] = []
    if (itemIds.length) { const scanResult = await supabase.from("scans").select("id", { count: "exact" }).in("item_id", itemIds); if (scanResult.error) { setError(new Error(scanResult.error.message)); setStats(null); setLoading(false); return }; scanCount = scanResult.count ?? 0; scanIds = (scanResult.data ?? []).map(row => row.id) }
    const sentResult = await supabase.from("messages").select("id", { count: "exact", head: true }).eq("sender_id", userId)
    if (sentResult.error) { setError(new Error(sentResult.error.message)); setStats(null); setLoading(false); return }
    let receivedMessageCount = 0
    if (scanIds.length) { const receivedResult = await supabase.from("messages").select("id", { count: "exact", head: true }).in("scan_id", scanIds).or(`sender_id.is.null,sender_id.neq.${userId}`); if (receivedResult.error) { setError(new Error(receivedResult.error.message)); setStats(null); setLoading(false); return }; receivedMessageCount = receivedResult.count ?? 0 }
    const cutoffIso = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString()
    const recentItems = await supabase.from("items").select("id", { count: "exact", head: true }).eq("user_id", userId).gte("created_at", cutoffIso)
    if (recentItems.error) { setError(new Error(recentItems.error.message)); setStats(null); setLoading(false); return }
    const recentScans = itemIds.length ? await supabase.from("scans").select("id", { count: "exact", head: true }).in("item_id", itemIds).gte("created_at", cutoffIso) : { count: 0, error: null }
    if (recentScans.error) { setError(new Error(recentScans.error.message)); setStats(null); setLoading(false); return }
    const recentMessages = await supabase.from("messages").select("id", { count: "exact", head: true }).eq("sender_id", userId).gte("created_at", cutoffIso)
    if (recentMessages.error) { setError(new Error(recentMessages.error.message)); setStats(null); setLoading(false); return }
    const cutoff = Date.now() - 30 * 24 * 60 * 60 * 1000
    setStats({ itemCount: itemResult.count ?? 0, scanCount, receivedMessageCount, sentMessageCount: sentResult.count ?? 0, hasRecentActivity: Boolean(recentItems.count || recentScans.count || recentMessages.count) || Boolean(createdAt && new Date(createdAt).getTime() >= cutoff) }); setLoading(false)
  } catch (loadError) { setError(loadError instanceof Error ? loadError : new Error("사용자 관리 데이터를 불러오지 못했습니다.")); } finally { setLoading(false); }
  }, [userId, createdAt])
  useEffect(() => { void load() }, [load]); return { stats, loading, error, reload: load }
}
