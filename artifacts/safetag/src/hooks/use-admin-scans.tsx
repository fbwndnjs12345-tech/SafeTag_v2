import { useCallback, useEffect, useState } from "react"
import { supabase } from "@/lib/supabase"

export const ADMIN_SCANS_PAGE_SIZE = 20

export type AdminScanListItem = {
  id: string
  item_id: string
  scanned_by: string | null
  location: string | null
  latitude?: number | null
  longitude?: number | null
  created_at: string
  item?: { id: string; name: string; user_id: string } | null
  owner?: { id: string; full_name: string | null; email: string } | null
  scanner?: { id: string; full_name: string | null; email: string } | null
}

export type AdminScanDetail = AdminScanListItem & {
  note?: string | null
  latitude?: number | null
  longitude?: number | null
  accuracy?: number | null
}

export type AdminScanMessage = {
  id: string
  scan_id: string
  sender_id: string | null
  content: string
  created_at: string
}

function asError(error: { message: string } | null) {
  return error ? new Error(error.message) : null
}

function escapeFilter(value: string) {
  return value.replace(/[,()]/g, " ")
}

async function resolveSearchIds(search: string) {
  const term = escapeFilter(search.trim())
  if (!term) return { itemIds: [], userIds: [] }

  const idMatch = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(term)
  const [{ data: items, error: itemError }, { data: users, error: userError }] = await Promise.all([
    supabase.from("items").select("id").or(`name.ilike.%${term}%${idMatch ? `,id.eq.${term}` : ""}`),
    supabase.from("users").select("id").or(`full_name.ilike.%${term}%,email.ilike.%${term}%`),
  ])
  if (itemError) throw new Error(itemError.message)
  if (userError) throw new Error(userError.message)
  return { itemIds: (items ?? []).map(row => row.id), userIds: (users ?? []).map(row => row.id) }
}

async function enrichScans(rows: Array<{ id: string; item_id: string; scanned_by: string | null; location: string | null; created_at: string }>) {
  if (!rows.length) return [] as AdminScanListItem[]
  const itemIds = Array.from(new Set(rows.map(row => row.item_id)))
  const scannerIds = Array.from(new Set(rows.map(row => row.scanned_by).filter(Boolean) as string[]))

  const [{ data: items, error: itemError }, { data: scanners, error: scannerError }] = await Promise.all([
    supabase.from("items").select("id,name,user_id").in("id", itemIds),
    scannerIds.length ? supabase.from("users").select("id,full_name,email").in("id", scannerIds) : Promise.resolve({ data: [], error: null }),
  ])
  if (itemError) throw new Error(itemError.message)
  if (scannerError) throw new Error(scannerError.message)

  const ownerIds = Array.from(new Set((items ?? []).map(item => item.user_id)))
  const { data: owners, error: ownerError } = ownerIds.length
    ? await supabase.from("users").select("id,full_name,email").in("id", ownerIds)
    : { data: [], error: null }
  if (ownerError) throw new Error(ownerError.message)

  const itemMap = new Map((items ?? []).map(item => [item.id, item]))
  const ownerMap = new Map((owners ?? []).map(owner => [owner.id, owner]))
  const scannerMap = new Map((scanners ?? []).map(scanner => [scanner.id, scanner]))

  return rows.map(row => ({
    ...row,
    item: itemMap.get(row.item_id) ?? null,
    owner: itemMap.get(row.item_id) ? ownerMap.get(itemMap.get(row.item_id)!.user_id) ?? null : null,
    scanner: row.scanned_by ? scannerMap.get(row.scanned_by) ?? null : null,
  })) as AdminScanListItem[]
}

export function useAdminScansPage(page: number, search: string, dateRange: string, sort: "desc" | "asc", locationOnly = false) {
  const [data, setData] = useState<AdminScanListItem[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<Error | null>(null)

  const load = useCallback(async () => {
    setLoading(true); setError(null)
    try {
      const from = page * ADMIN_SCANS_PAGE_SIZE
      const to = from + ADMIN_SCANS_PAGE_SIZE - 1
      const { itemIds, userIds } = await resolveSearchIds(search)
      let q = supabase.from("scans").select("id,item_id,scanned_by,location,latitude,longitude,created_at", { count: "exact" }).order("created_at", { ascending: sort === "asc" }).range(from, to)
      const term = search.trim()
      if (term) {
        const idMatch = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(term)
        const clauses: string[] = []
        if (idMatch) clauses.push(`id.eq.${term}`)
        if (itemIds.length) clauses.push(`item_id.in.(${itemIds.join(",")})`)
        if (userIds.length) clauses.push(`scanned_by.in.(${userIds.join(",")})`)
        if (!clauses.length) { setData([]); setTotal(0); setLoading(false); return }
        q = q.or(clauses.join(","))
      }
      if (locationOnly) q = q.not("latitude","is",null).not("longitude","is",null)
      if (dateRange !== "all") {
        const days = dateRange === "today" ? 1 : dateRange === "7d" ? 7 : 30
        const start = new Date()
        if (dateRange === "today") start.setHours(0, 0, 0, 0)
        else start.setDate(start.getDate() - days)
        q = q.gte("created_at", start.toISOString())
      }
      const { data: rows, count, error: scanError } = await q
      if (scanError) throw new Error(scanError.message)
      setData(await enrichScans((rows ?? []) as Array<{ id: string; item_id: string; scanned_by: string | null; location: string | null; latitude:number|null; longitude:number|null; created_at: string }>))
      setTotal(count ?? 0)
    } catch (e) {
      setError(e instanceof Error ? e : new Error("스캔 기록을 불러오지 못했습니다."))
      setData([]); setTotal(0)
    } finally { setLoading(false) }
  }, [page, search, dateRange, sort, locationOnly])

  useEffect(() => { void load() }, [load])
  return { data, total, loading, error, reload: load }
}

export function useAdminScanDetail(scanId: string) {
  const [scan, setScan] = useState<AdminScanDetail | null>(null)
  const [messages, setMessages] = useState<AdminScanMessage[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<Error | null>(null)

  const load = useCallback(async () => {
    if (!scanId) return
    setLoading(true); setError(null)
    try {
      const { data: row, error: scanError } = await supabase.from("scans").select("id,item_id,scanned_by,location,note,latitude,longitude,accuracy,created_at").eq("id", scanId).maybeSingle()
      if (scanError) throw new Error(scanError.message)
      if (!row) throw new Error("스캔 기록을 찾을 수 없습니다.")

      const { data: item, error: itemError } = await supabase.from("items").select("id,name,user_id,category,status,qr_active").eq("id", row.item_id).maybeSingle()
      if (itemError) throw new Error(itemError.message)
      const userIds = [item?.user_id, row.scanned_by].filter(Boolean) as string[]
      const { data: users, error: userError } = userIds.length ? await supabase.from("users").select("id,full_name,email,created_at").in("id", Array.from(new Set(userIds))) : { data: [], error: null }
      if (userError) throw new Error(userError.message)
      const { data: messageRows, error: messageError } = await supabase.from("messages").select("id,scan_id,sender_id,content,created_at").eq("scan_id", scanId).order("created_at", { ascending: false })
      if (messageError) throw new Error(messageError.message)

      const userMap = new Map((users ?? []).map(user => [user.id, user]))
      setScan({ ...row, item: item ? { id: item.id, name: item.name, user_id: item.user_id } : null, owner: item ? userMap.get(item.user_id) ?? null : null, scanner: row.scanned_by ? userMap.get(row.scanned_by) ?? null : null } as AdminScanDetail)
      setMessages((messageRows ?? []) as AdminScanMessage[])
    } catch (e) {
      setError(asError(e instanceof Error ? e : new Error("스캔 기록을 불러오지 못했습니다.")))
      setScan(null); setMessages([])
    } finally { setLoading(false) }
  }, [scanId])

  useEffect(() => { void load() }, [load])
  return { scan, messages, loading, error, reload: load }
}
