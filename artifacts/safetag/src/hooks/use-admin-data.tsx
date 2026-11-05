import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { supabase } from "@/lib/supabase"

export type AdminUser = { id: string; email: string; full_name: string | null; created_at: string; is_active: boolean; item_count?: number }
export type AdminItem = { id: string; user_id: string; name: string; description?: string | null; category: string | null; brand?: string | null; color?: string | null; status: string; image_url?: string | null; qr_active: boolean; created_at: string; updated_at?: string; owner?: { full_name: string | null; email: string } | null }
export type AdminScan = { id: string; item_id: string; scanned_by: string | null; location: string | null; note?: string | null; latitude?: number | null; longitude?: number | null; accuracy?: number | null; created_at: string }
export type AdminMessage = { id: string; scan_id: string; sender_id: string | null; content: string; created_at: string }

export const ADMIN_USERS_PAGE_SIZE = 20
export const ADMIN_ITEMS_PAGE_SIZE = 20

function asError(error: unknown, fallback = "요청을 처리하지 못했습니다."): Error {
  if (error instanceof Error) return error
  if (typeof error === "object" && error !== null && "message" in error && typeof error.message === "string") {
    return new Error(error.message)
  }
  return new Error(fallback)
}

function useRequestSequence() {
  const sequence = useRef(0)
  const begin = useCallback(() => ++sequence.current, [])
  const isCurrent = useCallback((id: number) => id === sequence.current, [])
  const invalidate = useCallback(() => { sequence.current += 1 }, [])
  return useMemo(() => ({ begin, isCurrent, invalidate }), [begin, isCurrent, invalidate])
}

function useMountedRequest(load: () => Promise<void>) {
  useEffect(() => {
    void load()
  }, [load])
}

export function useAdminUsers(limit?: number) {
  const [data, setData] = useState<AdminUser[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<Error | null>(null)
  const request = useRequestSequence()

  const load = useCallback(async () => {
    const id = request.begin()
    setLoading(true)
    setError(null)
    try {
      let query = supabase.from("users").select("id,email,full_name,created_at,is_active").order("created_at", { ascending: false })
      if (typeof limit === "number" && Number.isFinite(limit) && limit > 0) query = query.limit(Math.floor(limit))
      const result = await query
      if (result.error) throw result.error
      if (request.isCurrent(id)) setData((result.data ?? []) as AdminUser[])
    } catch (cause) {
      if (request.isCurrent(id)) {
        setData([])
        setError(asError(cause, "사용자 목록을 불러오지 못했습니다."))
      }
    } finally {
      if (request.isCurrent(id)) setLoading(false)
    }
  }, [limit, request])
  useMountedRequest(load)
  useEffect(() => request.invalidate, [request])
  return { data, loading, error, reload: load }
}

export function useAdminUsersPage(page: number, search: string, status = "") {
  const [data, setData] = useState<AdminUser[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<Error | null>(null)
  const request = useRequestSequence()

  const load = useCallback(async () => {
    const id = request.begin()
    setLoading(true)
    setError(null)
    try {
      const safePage = Number.isFinite(page) ? Math.max(0, Math.floor(page)) : 0
      const from = safePage * ADMIN_USERS_PAGE_SIZE
      const to = from + ADMIN_USERS_PAGE_SIZE - 1
      let query = supabase.from("users")
        .select("id,email,full_name,created_at,is_active", { count: "exact" })
        .order("created_at", { ascending: false })
        .range(from, to)

      const term = search.trim()
      if (term) {
        const escaped = term.replace(/[,%()]/g, " ")
        const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(term)
        query = query.or(`full_name.ilike.%${escaped}%,email.ilike.%${escaped}%${isUuid ? `,id.eq.${term}` : ""}`)
      }
      if (status === "active") query = query.eq("is_active", true)
      if (status === "inactive") query = query.eq("is_active", false)

      const result = await query
      if (result.error) throw result.error
      const users = (result.data ?? []) as AdminUser[]
      if (users.length) {
        const { data: itemRows, error: itemError } = await supabase.from("items").select("user_id").in("user_id", users.map(user => user.id))
        if (itemError) throw itemError
        const counts = new Map<string, number>()
        for (const row of itemRows ?? []) counts.set(row.user_id, (counts.get(row.user_id) ?? 0) + 1)
        for (const user of users) user.item_count = counts.get(user.id) ?? 0
      }
      if (request.isCurrent(id)) {
        setData(users)
        setTotal(result.count ?? 0)
      }
    } catch (cause) {
      if (request.isCurrent(id)) {
        setData([])
        setTotal(0)
        setError(asError(cause, "사용자 목록을 불러오지 못했습니다."))
      }
    } finally {
      if (request.isCurrent(id)) setLoading(false)
    }
  }, [page, search, status, request])
  useMountedRequest(load)
  useEffect(() => request.invalidate, [request])
  return { data, total, loading, error, reload: load }
}

export function useAdminUserDetail(userId: string) {
  const [user, setUser] = useState<AdminUser | null>(null)
  const [items, setItems] = useState<AdminItem[]>([])
  const [scans, setScans] = useState<AdminScan[]>([])
  const [messages, setMessages] = useState<AdminMessage[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<Error | null>(null)
  const request = useRequestSequence()

  const load = useCallback(async () => {
    const id = request.begin()
    if (!userId) {
      setUser(null); setItems([]); setScans([]); setMessages([]); setLoading(false); setError(null)
      return
    }
    setLoading(true); setError(null)
    try {
      const userResult = await supabase.from("users").select("id,email,full_name,created_at,is_active").eq("id", userId).maybeSingle()
      if (userResult.error) throw userResult.error
      if (!userResult.data) throw new Error("사용자를 찾을 수 없습니다.")

      const itemResult = await supabase.from("items").select("id,user_id,name,category,status,qr_active,created_at").eq("user_id", userId).order("created_at", { ascending: false })
      if (itemResult.error) throw itemResult.error
      const itemRows = itemResult.data ?? []
      const itemIds = itemRows.map(item => item.id)

      let scanRows: AdminScan[] = []
      if (itemIds.length) {
        const scanResult = await supabase.from("scans").select("id,item_id,scanned_by,location,created_at").in("item_id", itemIds).order("created_at", { ascending: false })
        if (scanResult.error) throw scanResult.error
        scanRows = (scanResult.data ?? []) as AdminScan[]
      }

      const scanIds = scanRows.map(scan => scan.id)
      let messageRows: AdminMessage[] = []
      const messageFilter = scanIds.length
        ? `sender_id.eq.${userId},scan_id.in.(${scanIds.join(",")})`
        : `sender_id.eq.${userId}`
      const messageResult = await supabase.from("messages").select("id,scan_id,sender_id,content,created_at").or(messageFilter).order("created_at", { ascending: false })
      if (messageResult.error) throw messageResult.error
      messageRows = (messageResult.data ?? []) as AdminMessage[]

      if (request.isCurrent(id)) {
        setUser({ ...(userResult.data as AdminUser), item_count: itemRows.length })
        setItems(itemRows as AdminItem[])
        setScans(scanRows)
        setMessages(messageRows)
      }
    } catch (cause) {
      if (request.isCurrent(id)) setError(asError(cause, "사용자 정보를 불러오지 못했습니다."))
    } finally {
      if (request.isCurrent(id)) setLoading(false)
    }
  }, [userId, request])
  useMountedRequest(load)
  useEffect(() => request.invalidate, [request])

  const setActive = useCallback(async (active: boolean) => {
    if (!userId) throw new Error("사용자를 찾을 수 없습니다.")
    const { error: updateError } = await supabase.rpc("admin_set_user_active", { p_user_id: userId, p_is_active: active })
    if (updateError) throw new Error(updateError.message)
    await load()
  }, [userId, load])

  return { user, items, scans, messages, loading, error, reload: load, setActive }
}

export function useAdminItemsPage(page: number, search: string, status: string, category: string) {
  const [data, setData] = useState<AdminItem[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<Error | null>(null)
  const request = useRequestSequence()

  const load = useCallback(async () => {
    const id = request.begin()
    setLoading(true); setError(null)
    try {
      const safePage = Number.isFinite(page) ? Math.max(0, Math.floor(page)) : 0
      const from = safePage * ADMIN_ITEMS_PAGE_SIZE
      const to = from + ADMIN_ITEMS_PAGE_SIZE - 1
      let query = supabase.from("items").select("id,user_id,name,category,status,qr_active,created_at", { count: "exact" }).order("created_at", { ascending: false }).range(from, to)
      const term = search.trim()

      if (term) {
        const escaped = term.replace(/[,%()]/g, " ")
        const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(term)
        const { data: owners, error: ownerError } = await supabase.from("users").select("id").or(`full_name.ilike.%${escaped}%,email.ilike.%${escaped}%`)
        if (ownerError) throw ownerError
        const ownerIds = (owners ?? []).map(owner => owner.id)
        const clauses = [`name.ilike.%${escaped}%`, ...(isUuid ? [`id.eq.${term}`] : [])]
        if (ownerIds.length) clauses.push(`user_id.in.(${ownerIds.join(",")})`)
        query = query.or(clauses.join(","))
      }
      if (status) query = query.eq("status", status)
      if (category) query = query.eq("category", category)

      const result = await query
      if (result.error) throw result.error
      const items = (result.data ?? []) as AdminItem[]
      if (items.length) {
        const ownerIds = Array.from(new Set(items.map(item => item.user_id)))
        const { data: owners, error: ownerError } = await supabase.from("users").select("id,full_name,email").in("id", ownerIds)
        if (ownerError) throw ownerError
        const ownerMap = new Map((owners ?? []).map(owner => [owner.id, { full_name: owner.full_name, email: owner.email }]))
        for (const item of items) item.owner = ownerMap.get(item.user_id) ?? null
      }
      if (request.isCurrent(id)) { setData(items); setTotal(result.count ?? 0) }
    } catch (cause) {
      if (request.isCurrent(id)) { setData([]); setTotal(0); setError(asError(cause, "물품 목록을 불러오지 못했습니다.")) }
    } finally {
      if (request.isCurrent(id)) setLoading(false)
    }
  }, [page, search, status, category, request])
  useMountedRequest(load)
  useEffect(() => request.invalidate, [request])
  return { data, total, loading, error, reload: load }
}

export function useAdminItemFilters() {
  const [statuses, setStatuses] = useState<string[]>([])
  const [categories, setCategories] = useState<string[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<Error | null>(null)
  const request = useRequestSequence()

  const load = useCallback(async () => {
    const id = request.begin()
    setLoading(true); setError(null)
    try {
      const [statusResult, categoryResult] = await Promise.all([
        supabase.from("items").select("status").order("status"),
        supabase.from("items").select("category").not("category", "is", null).order("category"),
      ])
      if (statusResult.error) throw statusResult.error
      if (categoryResult.error) throw categoryResult.error
      if (request.isCurrent(id)) {
        setStatuses(Array.from(new Set((statusResult.data ?? []).map(row => row.status).filter(Boolean))))
        setCategories(Array.from(new Set((categoryResult.data ?? []).map(row => row.category).filter(Boolean) as string[])))
      }
    } catch (cause) {
      if (request.isCurrent(id)) setError(asError(cause, "물품 필터를 불러오지 못했습니다."))
    } finally {
      if (request.isCurrent(id)) setLoading(false)
    }
  }, [request])
  useMountedRequest(load)
  useEffect(() => request.invalidate, [request])
  return { statuses, categories, loading, error, reload: load }
}

export function useAdminItemDetail(itemId: string) {
  const [item, setItem] = useState<AdminItem | null>(null)
  const [owner, setOwner] = useState<AdminUser | null>(null)
  const [scans, setScans] = useState<AdminScan[]>([])
  const [messages, setMessages] = useState<AdminMessage[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<Error | null>(null)
  const request = useRequestSequence()

  const load = useCallback(async () => {
    const id = request.begin()
    if (!itemId) { setItem(null); setOwner(null); setScans([]); setMessages([]); setLoading(false); setError(null); return }
    setLoading(true); setError(null)
    try {
      const itemResult = await supabase.from("items").select("id,user_id,name,description,category,brand,color,status,image_url,qr_active,created_at,updated_at").eq("id", itemId).maybeSingle()
      if (itemResult.error) throw itemResult.error
      if (!itemResult.data) throw new Error("물품을 찾을 수 없습니다.")
      const row = itemResult.data as AdminItem

      const [ownerResult, scanResult] = await Promise.all([
        supabase.from("users").select("id,email,full_name,created_at,is_active").eq("id", row.user_id).maybeSingle(),
        supabase.from("scans").select("id,item_id,scanned_by,location,note,latitude,longitude,accuracy,created_at").eq("item_id", itemId).order("created_at", { ascending: false }).limit(50),
      ])
      if (ownerResult.error) throw ownerResult.error
      if (scanResult.error) throw scanResult.error
      const scanRows = (scanResult.data ?? []) as AdminScan[]
      const scanIds = scanRows.map(scan => scan.id)
      let messageRows: AdminMessage[] = []
      if (scanIds.length) {
        const messageResult = await supabase.from("messages").select("id,scan_id,sender_id,content,created_at").in("scan_id", scanIds).order("created_at", { ascending: false }).limit(100)
        if (messageResult.error) throw messageResult.error
        messageRows = (messageResult.data ?? []) as AdminMessage[]
      }
      if (request.isCurrent(id)) {
        setItem(row)
        setOwner(ownerResult.data ? ownerResult.data as AdminUser : null)
        setScans(scanRows)
        setMessages(messageRows)
      }
    } catch (cause) {
      if (request.isCurrent(id)) setError(asError(cause, "물품 정보를 불러오지 못했습니다."))
    } finally {
      if (request.isCurrent(id)) setLoading(false)
    }
  }, [itemId, request])
  useMountedRequest(load)
  useEffect(() => request.invalidate, [request])
  return { item, owner, scans, messages, loading, error, reload: load }
}

function useAdminSimpleList<T>(table: "items" | "scans" | "messages", columns: string, limit?: number) {
  const [data, setData] = useState<T[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<Error | null>(null)
  const request = useRequestSequence()

  const load = useCallback(async () => {
    const id = request.begin()
    setLoading(true); setError(null)
    try {
      let query = supabase.from(table).select(columns).order("created_at", { ascending: false })
      if (typeof limit === "number" && Number.isFinite(limit) && limit > 0) query = query.limit(Math.floor(limit))
      const result = await query
      if (result.error) throw result.error
      if (request.isCurrent(id)) setData((result.data ?? []) as T[])
    } catch (cause) {
      if (request.isCurrent(id)) { setData([]); setError(asError(cause, "목록을 불러오지 못했습니다.")) }
    } finally {
      if (request.isCurrent(id)) setLoading(false)
    }
  }, [table, columns, limit, request])
  useMountedRequest(load)
  useEffect(() => request.invalidate, [request])
  return { data, loading, error, reload: load }
}

export function useAdminItems(limit?: number) {
  return useAdminSimpleList<AdminItem>("items", "id,user_id,name,status,created_at", limit)
}

export function useAdminScans(limit?: number) {
  return useAdminSimpleList<AdminScan>("scans", "id,item_id,scanned_by,location,created_at", limit)
}

export function useAdminMessages(limit?: number) {
  return useAdminSimpleList<AdminMessage>("messages", "id,scan_id,sender_id,content,created_at", limit)
}

export async function getAdminCount(table: "users" | "items" | "scans" | "messages") {
  const { count, error } = await supabase.from(table).select("id", { count: "exact", head: true })
  if (error) throw new Error(error.message)
  return count ?? 0
}
