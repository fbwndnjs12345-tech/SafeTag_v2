import { useCallback, useEffect, useState } from "react"
import { supabase } from "@/lib/supabase"

export type AdminUser = { id: string; email: string; full_name: string | null; created_at: string; item_count?: number }
export type AdminItem = { id: string; user_id: string; name: string; category: string | null; status: string; qr_active: boolean; created_at: string }
export type AdminScan = { id: string; item_id: string; scanned_by: string | null; location: string | null; created_at: string }
export type AdminMessage = { id: string; scan_id: string; sender_id: string | null; content: string; created_at: string }

export const ADMIN_USERS_PAGE_SIZE = 20

async function getError(error: { message: string } | null) {
  return error ? new Error(error.message) : null
}

export function useAdminUsers(limit?: number) {
  const [data, setData] = useState<AdminUser[]>([]); const [loading, setLoading] = useState(true); const [error, setError] = useState<Error | null>(null)
  const load = useCallback(async () => { setLoading(true); const q = supabase.from("users").select("id,email,full_name,created_at").order("created_at", { ascending: false }); if (limit) q.limit(limit); const { data, error } = await q; setData((data ?? []) as AdminUser[]); setError(await getError(error)); setLoading(false) }, [limit])
  useEffect(() => { void load() }, [load]); return { data, loading, error, reload: load }
}

export function useAdminUsersPage(page: number, search: string) {
  const [data, setData] = useState<AdminUser[]>([]); const [total, setTotal] = useState(0); const [loading, setLoading] = useState(true); const [error, setError] = useState<Error | null>(null)
  const load = useCallback(async () => {
    setLoading(true); setError(null)
    const from = page * ADMIN_USERS_PAGE_SIZE; const to = from + ADMIN_USERS_PAGE_SIZE - 1
    let q = supabase.from("users").select("id,email,full_name,created_at", { count: "exact" }).order("created_at", { ascending: false }).range(from, to)
    const term = search.trim()
    if (term) {
      const escaped = term.replace(/[,()]/g, " ")
      q = q.or(`full_name.ilike.%${escaped}%,email.ilike.%${escaped}%${/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(term) ? `,id.eq.${term}` : ""}`)
    }
    const { data, count, error } = await q
    if (error) { setError(await getError(error)); setData([]); setTotal(0); setLoading(false); return }
    const users = (data ?? []) as AdminUser[]
    if (users.length) {
      const ids = users.map(user => user.id)
      const { data: itemRows } = await supabase.from("items").select("user_id").in("user_id", ids)
      const counts = new Map<string, number>()
      ;(itemRows ?? []).forEach(row => counts.set(row.user_id, (counts.get(row.user_id) ?? 0) + 1))
      users.forEach(user => { user.item_count = counts.get(user.id) ?? 0 })
    }
    setData(users); setTotal(count ?? 0); setLoading(false)
  }, [page, search])
  useEffect(() => { void load() }, [load]); return { data, total, loading, error, reload: load }
}

export function useAdminUserDetail(userId: string) {
  const [user, setUser] = useState<AdminUser | null>(null); const [items, setItems] = useState<AdminItem[]>([]); const [scans, setScans] = useState<AdminScan[]>([]); const [messages, setMessages] = useState<AdminMessage[]>([]); const [loading, setLoading] = useState(true); const [error, setError] = useState<Error | null>(null)
  const load = useCallback(async () => {
    if (!userId) return
    setLoading(true); setError(null)
    const userResult = await supabase.from("users").select("id,email,full_name,created_at").eq("id", userId).maybeSingle()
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
  }, [userId])
  useEffect(() => { void load() }, [load]); return { user, items, scans, messages, loading, error, reload: load }
}

export function useAdminItems(limit?: number) {
  const [data, setData] = useState<AdminItem[]>([]); const [loading, setLoading] = useState(true); const [error, setError] = useState<Error | null>(null)
  const load = useCallback(async () => { setLoading(true); const q = supabase.from("items").select("id,user_id,name,status,created_at").order("created_at", { ascending: false }); if (limit) q.limit(limit); const { data, error } = await q; setData((data ?? []) as AdminItem[]); setError(await getError(error)); setLoading(false) }, [limit])
  useEffect(() => { void load() }, [load]); return { data, loading, error, reload: load }
}

export function useAdminScans(limit?: number) {
  const [data, setData] = useState<AdminScan[]>([]); const [loading, setLoading] = useState(true); const [error, setError] = useState<Error | null>(null)
  const load = useCallback(async () => { setLoading(true); const q = supabase.from("scans").select("id,item_id,scanned_by,location,created_at").order("created_at", { ascending: false }); if (limit) q.limit(limit); const { data, error } = await q; setData((data ?? []) as AdminScan[]); setError(await getError(error)); setLoading(false) }, [limit]); useEffect(() => { void load() }, [load]); return { data, loading, error, reload: load }
}

export function useAdminMessages(limit?: number) {
  const [data, setData] = useState<AdminMessage[]>([]); const [loading, setLoading] = useState(true); const [error, setError] = useState<Error | null>(null)
  const load = useCallback(async () => { setLoading(true); const q = supabase.from("messages").select("id,scan_id,sender_id,content,created_at").order("created_at", { ascending: false }); if (limit) q.limit(limit); const { data, error } = await q; setData((data ?? []) as AdminMessage[]); setError(await getError(error)); setLoading(false) }, [limit]); useEffect(() => { void load() }, [load]); return { data, loading, error, reload: load }
}

export async function getAdminCount(table: "users" | "items" | "scans" | "messages") {
  const { count, error } = await supabase.from(table).select("id", { count: "exact", head: true })
  if (error) throw new Error(error.message)
  return count ?? 0
}
