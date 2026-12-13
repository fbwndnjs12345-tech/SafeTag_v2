import { useCallback, useEffect, useState } from "react"
import { supabase } from "@/lib/supabase"

export type AdminUser = { id: string; email: string; full_name: string | null; created_at: string; is_active: boolean; item_count?: number }
export type AdminItem = { id: string; user_id: string; name: string; description?: string | null; category: string | null; brand?: string | null; color?: string | null; status: string; image_url?: string | null; qr_active: boolean; created_at: string; updated_at?: string; owner?: { id: string; full_name: string | null; email: string } | null }
export type AdminScan = { id: string; item_id: string; scanned_by: string | null; location: string | null; note?: string | null; latitude?: number | null; longitude?: number | null; accuracy?: number | null; created_at: string }
export type AdminMessage = { id: string; scan_id: string; sender_id: string | null; content: string; created_at: string }

export const ADMIN_USERS_PAGE_SIZE = 20
export const ADMIN_ITEMS_PAGE_SIZE = 20

async function getError(error: { message: string } | null) {
  return error ? new Error(error.message) : null
}

export function useAdminUsers(limit?: number) {
  const [data, setData] = useState<AdminUser[]>([]); const [loading, setLoading] = useState(true); const [error, setError] = useState<Error | null>(null)
  const load = useCallback(async () => { try { setLoading(true); const q = supabase.from("users").select("id,email,full_name,created_at,is_active").order("created_at", { ascending: false }); if (limit) q.limit(limit); const { data, error } = await q; setData((data ?? []) as AdminUser[]); setError(await getError(error)); setLoading(false) } catch (loadError) { setError(loadError instanceof Error ? loadError : new Error("관리자 데이터를 불러오지 못했습니다.")); } finally { setLoading(false); }
  }, [limit])
  useEffect(() => { void load() }, [load]); return { data, loading, error, reload: load }
}

export function useAdminUsersPage(page: number, search: string, status = "") {
  const [data, setData] = useState<AdminUser[]>([]); const [total, setTotal] = useState(0); const [loading, setLoading] = useState(true); const [error, setError] = useState<Error | null>(null)
  const load = useCallback(async () => { try {
    setLoading(true); setError(null)
    const from = page * ADMIN_USERS_PAGE_SIZE; const to = from + ADMIN_USERS_PAGE_SIZE - 1
    let q = supabase.from("users").select("id,email,full_name,created_at,is_active", { count: "exact" }).order("created_at", { ascending: false }).range(from, to)
    const term = search.trim()
    if (term) {
      const escaped = term.replace(/[,()]/g, " ")
      q = q.or(`full_name.ilike.%${escaped}%,email.ilike.%${escaped}%${/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(term) ? `,id.eq.${term}` : ""}`)
    }
    if (status === "active") q = q.eq("is_active", true)
    if (status === "inactive") q = q.eq("is_active", false)
    const { data, count, error } = await q
    if (error) { setError(await getError(error)); setData([]); setTotal(0); setLoading(false); return }
    const users = (data ?? []) as AdminUser[]
    if (users.length) {
      const ids = users.map(user => user.id)
      const { data: itemRows } = await supabase.from("items").select("user_id").in("user_id", ids)
      const counts = new Map<string, number>(); (itemRows ?? []).forEach(row => counts.set(row.user_id, (counts.get(row.user_id) ?? 0) + 1)); users.forEach(user => { user.item_count = counts.get(user.id) ?? 0 })
    }
    setData(users); setTotal(count ?? 0); setLoading(false)
  } catch (loadError) { setError(loadError instanceof Error ? loadError : new Error("관리자 데이터를 불러오지 못했습니다.")); } finally { setLoading(false); }
  }, [page, search, status])
  useEffect(() => { void load() }, [load]); return { data, total, loading, error, reload: load }
}

export function useAdminUserDetail(userId: string) {
  const [user, setUser] = useState<AdminUser | null>(null); const [items, setItems] = useState<AdminItem[]>([]); const [scans, setScans] = useState<AdminScan[]>([]); const [messages, setMessages] = useState<AdminMessage[]>([]); const [loading, setLoading] = useState(true); const [error, setError] = useState<Error | null>(null)
  const load = useCallback(async () => { try {
    if (!userId) return
    setLoading(true); setError(null)
    const userResult = await supabase.from("users").select("id,email,full_name,created_at,is_active").eq("id", userId).maybeSingle()
    if (userResult.error || !userResult.data) { setError(new Error(userResult.error?.message ?? "사용자를 찾을 수 없습니다.")); setLoading(false); return }
    const itemResult = await supabase.from("items").select("id,user_id,name,category,status,qr_active,created_at").eq("user_id", userId).order("created_at", { ascending: false })
    if (itemResult.error) { setError(new Error(itemResult.error.message)); setLoading(false); return }
    const itemIds = (itemResult.data ?? []).map(item => item.id)
    let scanRows: AdminScan[] = []
    if (itemIds.length) {
      const scanResult = await supabase.from("scans").select("id,item_id,scanned_by,location,created_at").in("item_id", itemIds).order("created_at", { ascending: false })
      if (scanResult.error) { setError(new Error(scanResult.error.message)); setLoading(false); return }
      scanRows = (scanResult.data ?? []) as AdminScan[]
    }
    let messageRows: AdminMessage[] = []
    const scanIds = scanRows.map(scan => scan.id)
    if (scanIds.length || userId) {
      const parts = scanIds.length ? `sender_id.eq.${userId},scan_id.in.(${scanIds.join(",")})` : `sender_id.eq.${userId}`
      const messageResult = await supabase.from("messages").select("id,scan_id,sender_id,content,created_at").or(parts).order("created_at", { ascending: false })
      if (messageResult.error) { setError(new Error(messageResult.error.message)); setLoading(false); return }
      messageRows = (messageResult.data ?? []) as AdminMessage[]
    }
    setUser({ ...(userResult.data as AdminUser), item_count: itemResult.data?.length ?? 0 }); setItems((itemResult.data ?? []) as AdminItem[]); setScans(scanRows); setMessages(messageRows); setLoading(false)
  } catch (loadError) { setError(loadError instanceof Error ? loadError : new Error("관리자 데이터를 불러오지 못했습니다.")); } finally { setLoading(false); }
  }, [userId])
  useEffect(() => { void load() }, [load])

  const setActive = useCallback(async (active: boolean) => {
    const { error: updateError } = await supabase.rpc("admin_set_user_active", { p_user_id: userId, p_is_active: active })
    if (updateError) throw new Error(updateError.message)
    await load()
  }, [userId, load])

  return { user, items, scans, messages, loading, error, reload: load, setActive }
}

export function useAdminItemsPage(page: number, search: string, status: string, category: string, longLostOnly = false) {
  const [data, setData] = useState<AdminItem[]>([]); const [total, setTotal] = useState(0); const [loading, setLoading] = useState(true); const [error, setError] = useState<Error | null>(null)
  const load = useCallback(async () => { try {
    setLoading(true); setError(null)
    const from = page * ADMIN_ITEMS_PAGE_SIZE; const to = from + ADMIN_ITEMS_PAGE_SIZE - 1
    let q = supabase.from("items").select("id,user_id,name,category,status,qr_active,created_at", { count: "exact" }).order("created_at", { ascending: false }).range(from, to)
    const term = search.trim()
    if (term) {
      const escaped = term.replace(/[,()]/g, " ")
      const idMatch = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(term)
      const { data: owners, error: ownerError } = await supabase.from("users").select("id").or(`full_name.ilike.%${escaped}%,email.ilike.%${escaped}%`)
      if (ownerError) { setError(new Error(ownerError.message)); setData([]); setTotal(0); setLoading(false); return }
      const ownerIds = (owners ?? []).map(owner => owner.id)
      const clauses = [`name.ilike.%${escaped}%`, ...(idMatch ? [`id.eq.${term}`] : [])]
      if (ownerIds.length) clauses.push(`user_id.in.(${ownerIds.join(",")})`)
      q = q.or(clauses.join(","))
    }
    if (longLostOnly) q = q.eq("status", "lost").lte("updated_at", new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString())
    else if (status) q = q.eq("status", status)
    if (category) q = q.eq("category", category)
    const { data: rows, count, error: itemError } = await q
    if (itemError) { setError(new Error(itemError.message)); setData([]); setTotal(0); setLoading(false); return }
    const items = (rows ?? []) as AdminItem[]
    if (items.length) {
      const ownerIds = Array.from(new Set(items.map(item => item.user_id)))
      const { data: owners, error: ownerError } = await supabase.from("users").select("id,full_name,email").in("id", ownerIds)
      if (ownerError) { setError(new Error(ownerError.message)); setData([]); setTotal(0); setLoading(false); return }
      const ownerMap = new Map((owners ?? []).map(owner => [owner.id, { id: owner.id, full_name: owner.full_name, email: owner.email }]))
      items.forEach(item => { item.owner = ownerMap.get(item.user_id) ?? null })
    }
    setData(items); setTotal(count ?? 0); setLoading(false)
  } catch (loadError) { setError(loadError instanceof Error ? loadError : new Error("관리자 데이터를 불러오지 못했습니다.")); } finally { setLoading(false); }
  }, [page, search, status, category, longLostOnly])
  useEffect(() => { void load() }, [load]); return { data, total, loading, error, reload: load }
}

export function useAdminItemFilters() {
  const [statuses, setStatuses] = useState<string[]>([]); const [categories, setCategories] = useState<string[]>([]); const [loading, setLoading] = useState(true); const [error, setError] = useState<Error | null>(null)
  const load = useCallback(async () => { try {
    setLoading(true); setError(null)
    const [statusResult, categoryResult] = await Promise.all([
      supabase.from("items").select("status").order("status"),
      supabase.from("items").select("category").not("category", "is", null).order("category"),
    ])
    const firstError = statusResult.error ?? categoryResult.error
    if (firstError) { setError(new Error(firstError.message)); setLoading(false); return }
    setStatuses(Array.from(new Set((statusResult.data ?? []).map(row => row.status).filter(Boolean))))
    setCategories(Array.from(new Set((categoryResult.data ?? []).map(row => row.category).filter(Boolean) as string[])))
    setLoading(false)
  } catch (loadError) { setError(loadError instanceof Error ? loadError : new Error("관리자 데이터를 불러오지 못했습니다.")); } finally { setLoading(false); }
  }, [])
  useEffect(() => { void load() }, [load]); return { statuses, categories, loading, error, reload: load }
}

export function useAdminItemDetail(itemId: string) {
  const [item, setItem] = useState<AdminItem | null>(null); const [owner, setOwner] = useState<AdminUser | null>(null); const [scans, setScans] = useState<AdminScan[]>([]); const [messages, setMessages] = useState<AdminMessage[]>([]); const [loading, setLoading] = useState(true); const [error, setError] = useState<Error | null>(null)
  const load = useCallback(async () => { try {
    if (!itemId) return
    setLoading(true); setError(null)
    const itemResult = await supabase.from("items").select("id,user_id,name,description,category,brand,color,status,image_url,qr_active,created_at,updated_at").eq("id", itemId).maybeSingle()
    if (itemResult.error || !itemResult.data) { setError(new Error(itemResult.error?.message ?? "물품을 찾을 수 없습니다.")); setLoading(false); return }
    const row = itemResult.data as AdminItem
    const [ownerResult, scanResult] = await Promise.all([
      supabase.from("users").select("id,email,full_name,created_at").eq("id", row.user_id).maybeSingle(),
      supabase.from("scans").select("id,item_id,scanned_by,location,note,latitude,longitude,accuracy,created_at").eq("item_id", itemId).order("created_at", { ascending: false }).limit(50),
    ])
    if (ownerResult.error) { setError(new Error(ownerResult.error.message)); setLoading(false); return }
    if (scanResult.error) { setError(new Error(scanResult.error.message)); setLoading(false); return }
    const scanRows = (scanResult.data ?? []) as AdminScan[]
    const scanIds = scanRows.map(scan => scan.id)
    let messageRows: AdminMessage[] = []
    if (scanIds.length) {
      const messageResult = await supabase.from("messages").select("id,scan_id,sender_id,content,created_at").in("scan_id", scanIds).order("created_at", { ascending: false }).limit(100)
      if (messageResult.error) { setError(new Error(messageResult.error.message)); setLoading(false); return }
      messageRows = (messageResult.data ?? []) as AdminMessage[]
    }
    setItem(row); setOwner(ownerResult.data ? ownerResult.data as AdminUser : null); setScans(scanRows); setMessages(messageRows); setLoading(false)
  } catch (loadError) { setError(loadError instanceof Error ? loadError : new Error("관리자 데이터를 불러오지 못했습니다.")); } finally { setLoading(false); }
  }, [itemId])
  useEffect(() => { void load() }, [load]); return { item, owner, scans, messages, loading, error, reload: load }
}

export function useAdminItems(limit?: number) {
  const [data, setData] = useState<AdminItem[]>([]); const [loading, setLoading] = useState(true); const [error, setError] = useState<Error | null>(null)
  const load = useCallback(async () => { try { setLoading(true); const q = supabase.from("items").select("id,user_id,name,status,created_at").order("created_at", { ascending: false }); if (limit) q.limit(limit); const { data, error } = await q; setData((data ?? []) as AdminItem[]); setError(await getError(error)); setLoading(false) } catch (loadError) { setError(loadError instanceof Error ? loadError : new Error("관리자 데이터를 불러오지 못했습니다.")); } finally { setLoading(false); }
  }, [limit]); useEffect(() => { void load() }, [load]); return { data, loading, error, reload: load }
}

export function useAdminScans(limit?: number) {
  const [data, setData] = useState<AdminScan[]>([]); const [loading, setLoading] = useState(true); const [error, setError] = useState<Error | null>(null)
  const load = useCallback(async () => { try { setLoading(true); const q = supabase.from("scans").select("id,item_id,scanned_by,location,created_at").order("created_at", { ascending: false }); if (limit) q.limit(limit); const { data, error } = await q; setData((data ?? []) as AdminScan[]); setError(await getError(error)); setLoading(false) } catch (loadError) { setError(loadError instanceof Error ? loadError : new Error("관리자 데이터를 불러오지 못했습니다.")); } finally { setLoading(false); }
  }, [limit]); useEffect(() => { void load() }, [load]); return { data, loading, error, reload: load }
}

export function useAdminMessages(limit?: number) {
  const [data, setData] = useState<AdminMessage[]>([]); const [loading, setLoading] = useState(true); const [error, setError] = useState<Error | null>(null)
  const load = useCallback(async () => { try { setLoading(true); const q = supabase.from("messages").select("id,scan_id,sender_id,content,created_at").order("created_at", { ascending: false }); if (limit) q.limit(limit); const { data, error } = await q; setData((data ?? []) as AdminMessage[]); setError(await getError(error)); setLoading(false) } catch (loadError) { setError(loadError instanceof Error ? loadError : new Error("관리자 데이터를 불러오지 못했습니다.")); } finally { setLoading(false); }
  }, [limit]); useEffect(() => { void load() }, [load]); return { data, loading, error, reload: load }
}

export async function getAdminCount(table: "users" | "items" | "scans" | "messages") {
  const { count, error } = await supabase.from(table).select("id", { count: "exact", head: true })
  if (error) throw new Error(error.message)
  return count ?? 0
}
