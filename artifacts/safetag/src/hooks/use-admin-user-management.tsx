import { useCallback, useEffect, useState } from "react"
import { supabase } from "@/lib/supabase"
import type { AdminUser } from "@/hooks/use-admin-data"

export type AdminUserManagementRow = AdminUser & {
  avatar_url?: string | null
  admin_membership?: boolean
}

export type AdminUserStats = {
  itemCount: number
  scanCount: number
  receivedMessageCount: number
  sentMessageCount: number
  hasRecentActivity: boolean
}

export type AdminUserSort = "newest" | "oldest"

async function asError(error: { message: string } | null) {
  return error ? new Error(error.message) : null
}

export function useAdminUsersManagementPage(page: number, search: string, status = "", sort: AdminUserSort = "newest") {
  const [data, setData] = useState<AdminUserManagementRow[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<Error | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    const from = page * 20
    const to = from + 19
    let q = supabase
      .from("users")
      .select("id,email,full_name,avatar_url,created_at,is_active", { count: "exact" })
      .order("created_at", { ascending: sort === "oldest" })
      .range(from, to)

    const term = search.trim()
    if (term) {
      const escaped = term.replace(/[,()]/g, " ")
      const idMatch = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(term)
      const clauses = [`full_name.ilike.%${escaped}%`, `email.ilike.%${escaped}%`]
      if (idMatch) clauses.push(`id.eq.${term}`)
      q = q.or(clauses.join(","))
    }
    if (status === "active") q = q.eq("is_active", true)
    if (status === "inactive") q = q.eq("is_active", false)

    const { data: rows, count, error: userError } = await q
    if (userError) {
      setError(await asError(userError))
      setData([])
      setTotal(0)
      setLoading(false)
      return
    }

    const users = (rows ?? []) as AdminUserManagementRow[]
    if (users.length) {
      const ids = users.map(user => user.id)
      const [{ data: itemRows, error: itemError }, { data: adminRows, error: adminError }] = await Promise.all([
        supabase.from("items").select("user_id").in("user_id", ids),
        supabase.from("admins").select("user_id").in("user_id", ids),
      ])
      if (itemError) {
        setError(new Error(itemError.message))
        setData([])
        setTotal(0)
        setLoading(false)
        return
      }
      if (adminError) {
        setError(new Error(adminError.message))
        setData([])
        setTotal(0)
        setLoading(false)
        return
      }
      const itemCounts = new Map<string, number>()
      ;(itemRows ?? []).forEach(row => itemCounts.set(row.user_id, (itemCounts.get(row.user_id) ?? 0) + 1))
      const adminIds = new Set((adminRows ?? []).map(row => row.user_id))
      users.forEach(user => {
        user.item_count = itemCounts.get(user.id) ?? 0
        user.admin_membership = adminIds.has(user.id)
      })
    }

    setData(users)
    setTotal(count ?? 0)
    setLoading(false)
  }, [page, search, status, sort])

  useEffect(() => { void load() }, [load])
  return { data, total, loading, error, reload: load }
}

export function useAdminUserStats(userId: string, createdAt?: string) {
  const [stats, setStats] = useState<AdminUserStats | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<Error | null>(null)

  const load = useCallback(async () => {
    if (!userId) return
    setLoading(true)
    setError(null)

    const itemResult = await supabase
      .from("items")
      .select("id", { count: "exact" })
      .eq("user_id", userId)
    if (itemResult.error) {
      setError(new Error(itemResult.error.message))
      setStats(null)
      setLoading(false)
      return
    }

    const itemIds = (itemResult.data ?? []).map(row => row.id)
    let scanCount = 0
    let scanIds: string[] = []
    if (itemIds.length) {
      const scanResult = await supabase
        .from("scans")
        .select("id", { count: "exact" })
        .in("item_id", itemIds)
      if (scanResult.error) {
        setError(new Error(scanResult.error.message))
        setStats(null)
        setLoading(false)
        return
      }
      scanCount = scanResult.count ?? 0
      scanIds = (scanResult.data ?? []).map(row => row.id)
    }

    const sentResult = await supabase
      .from("messages")
      .select("id", { count: "exact", head: true })
      .eq("sender_id", userId)
    if (sentResult.error) {
      setError(new Error(sentResult.error.message))
      setStats(null)
      setLoading(false)
      return
    }

    let receivedMessageCount = 0
    if (scanIds.length) {
      const receivedResult = await supabase
        .from("messages")
        .select("id", { count: "exact", head: true })
        .in("scan_id", scanIds)
      if (receivedResult.error) {
        setError(new Error(receivedResult.error.message))
        setStats(null)
        setLoading(false)
        return
      }
      receivedMessageCount = receivedResult.count ?? 0
    }

    const cutoff = Date.now() - 30 * 24 * 60 * 60 * 1000
    const recentItemResult = await supabase
      .from("items")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId)
      .gte("created_at", new Date(cutoff).toISOString())
    if (recentItemResult.error) {
      setError(new Error(recentItemResult.error.message))
      setStats(null)
      setLoading(false)
      return
    }

    setStats({
      itemCount: itemResult.count ?? 0,
      scanCount,
      receivedMessageCount,
      sentMessageCount: sentResult.count ?? 0,
      hasRecentActivity: Boolean(recentItemResult.count) || Boolean(createdAt && new Date(createdAt).getTime() >= cutoff),
    })
    setLoading(false)
  }, [userId, createdAt])

  useEffect(() => { void load() }, [load])
  return { stats, loading, error, reload: load }
}

export async function getAdminMembership(userId: string) {
  const { data, error } = await supabase.from("admins").select("user_id").eq("user_id", userId).maybeSingle()
  if (error) throw new Error(error.message)
  return Boolean(data)
}
