import { useCallback, useEffect, useState } from "react"
import { supabase } from "@/lib/supabase"

export const ADMIN_MESSAGES_PAGE_SIZE = 20

type AdminMessageBase = { id: string; scan_id: string; sender_id: string | null; content: string; created_at: string }
export type AdminMessageListItem = AdminMessageBase & { sender?: { id: string; full_name: string | null; email: string } | null; scan?: { id: string; item_id: string; created_at: string } | null; item?: { id: string; name: string; user_id: string } | null; owner?: { id: string; full_name: string | null; email: string } | null }
export type AdminMessageDetail = AdminMessageListItem & { scan?: { id: string; item_id: string; scanned_by: string | null; location: string | null; note: string | null; created_at: string } | null; item?: { id: string; name: string; user_id: string; category: string | null; status: string; qr_active: boolean } | null }

function escapeFilter(value: string) { return value.replace(/[,()]/g, " ") }
function isUuid(value: string) { return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value) }

async function resolveSearchIds(search: string) {
  const term = escapeFilter(search.trim())
  if (!term) return { scanIds: [] as string[], senderIds: [] as string[], ownerScanIds: [] as string[], idMatch: false }
  const idMatch = isUuid(term)
  const userQuery = supabase.from("users").select("id").or(`full_name.ilike.%${term}%,email.ilike.%${term}%`)
  const scanQuery = idMatch ? supabase.from("scans").select("id").eq("id", term) : Promise.resolve({ data: [], error: null })
  const [{ data: users, error: userError }, { data: scans, error: scanError }] = await Promise.all([userQuery, scanQuery])
  if (userError) throw new Error(userError.message)
  if (scanError) throw new Error(scanError.message)
  const senderIds = (users ?? []).map(row => row.id); const scanIds = (scans ?? []).map(row => row.id)
  let ownerScanIds: string[] = []
  if (senderIds.length) {
    const { data: ownedItems, error: itemError } = await supabase.from("items").select("id,user_id").in("user_id", senderIds)
    if (itemError) throw new Error(itemError.message)
    const ownedItemIds = (ownedItems ?? []).map(item => item.id)
    if (ownedItemIds.length) { const { data: ownerScans, error: ownerScanError } = await supabase.from("scans").select("id").in("item_id", ownedItemIds); if (ownerScanError) throw new Error(ownerScanError.message); ownerScanIds = (ownerScans ?? []).map(row => row.id) }
  }
  return { scanIds, senderIds, ownerScanIds, idMatch }
}

async function enrichMessages(rows: AdminMessageBase[]) {
  if (!rows.length) return [] as AdminMessageListItem[]
  const scanIds = Array.from(new Set(rows.map(row => row.scan_id))); const senderIds = Array.from(new Set(rows.map(row => row.sender_id).filter(Boolean) as string[]))
  const [{ data: scans, error: scanError }, { data: senders, error: senderError }] = await Promise.all([
    supabase.from("scans").select("id,item_id,created_at").in("id", scanIds), senderIds.length ? supabase.from("users").select("id,full_name,email").in("id", senderIds) : Promise.resolve({ data: [], error: null }),
  ])
  if (scanError) throw new Error(scanError.message); if (senderError) throw new Error(senderError.message)
  const itemIds = Array.from(new Set((scans ?? []).map(scan => scan.item_id)))
  const { data: items, error: itemError } = itemIds.length ? await supabase.from("items").select("id,name,user_id").in("id", itemIds) : { data: [], error: null }
  if (itemError) throw new Error(itemError.message)
  const ownerIds = Array.from(new Set((items ?? []).map(item => item.user_id)))
  const { data: owners, error: ownerError } = ownerIds.length ? await supabase.from("users").select("id,full_name,email").in("id", ownerIds) : { data: [], error: null }
  if (ownerError) throw new Error(ownerError.message)
  const scanMap = new Map((scans ?? []).map(scan => [scan.id, scan])); const senderMap = new Map((senders ?? []).map(user => [user.id, user])); const itemMap = new Map((items ?? []).map(item => [item.id, item])); const ownerMap = new Map((owners ?? []).map(user => [user.id, user]))
  return rows.map(row => { const scan = scanMap.get(row.scan_id); const item = scan ? itemMap.get(scan.item_id) : undefined; return { ...row, sender: row.sender_id ? senderMap.get(row.sender_id) ?? null : null, scan: scan ?? null, item: item ?? null, owner: item ? ownerMap.get(item.user_id) ?? null : null } })
}

export function useAdminMessagesPage(page: number, search: string, dateRange: string) {
  const [data, setData] = useState<AdminMessageListItem[]>([]); const [total, setTotal] = useState(0); const [loading, setLoading] = useState(true); const [error, setError] = useState<Error | null>(null)
  const load = useCallback(async () => {
    setLoading(true); setError(null)
    try {
      const from = page * ADMIN_MESSAGES_PAGE_SIZE; const to = from + ADMIN_MESSAGES_PAGE_SIZE - 1; const resolved = await resolveSearchIds(search)
      let q = supabase.from("messages").select("id,scan_id,sender_id,content,created_at", { count: "exact" }).order("created_at", { ascending: false }).range(from, to)
      const term = search.trim()
      if (term) { const clauses: string[] = [`content.ilike.%${escapeFilter(term)}%`]; if (resolved.idMatch) clauses.push(`id.eq.${term}`, `scan_id.eq.${term}`); if (resolved.senderIds.length) clauses.push(`sender_id.in.(${resolved.senderIds.join(",")})`); if (resolved.ownerScanIds.length) clauses.push(`scan_id.in.(${resolved.ownerScanIds.join(",")})`); q = q.or(clauses.join(",")) }
      if (dateRange !== "all") { const start = new Date(); if (dateRange === "today") start.setHours(0, 0, 0, 0); else start.setDate(start.getDate() - (dateRange === "7d" ? 7 : 30)); q = q.gte("created_at", start.toISOString()) }
      const { data: rows, count, error: messageError } = await q
      if (messageError) throw new Error(messageError.message)
      setData(await enrichMessages((rows ?? []) as AdminMessageBase[])); setTotal(count ?? 0)
    } catch (e) { setError(e instanceof Error ? e : new Error("메시지를 불러오지 못했습니다.")); setData([]); setTotal(0) } finally { setLoading(false) }
  }, [page, search, dateRange])
  useEffect(() => { void load() }, [load]); return { data, total, loading, error, reload: load }
}

export function useAdminMessageDetail(messageId: string) {
  const [message, setMessage] = useState<AdminMessageDetail | null>(null); const [loading, setLoading] = useState(true); const [error, setError] = useState<Error | null>(null)
  const load = useCallback(async () => {
    setLoading(true); setError(null); setMessage(null)
    const id = messageId.trim()
    if (!isUuid(id)) { setError(new Error("잘못된 메시지 주소입니다.")); setLoading(false); return }
    try {
      const { data: row, error: messageError } = await supabase.from("messages").select("id,scan_id,sender_id,content,created_at").eq("id", id).maybeSingle()
      if (messageError) throw new Error(messageError.message); if (!row) throw new Error("메시지를 찾을 수 없습니다.")
      const { data: scan, error: scanError } = await supabase.from("scans").select("id,item_id,scanned_by,location,note,created_at").eq("id", row.scan_id).maybeSingle()
      if (scanError) throw new Error(scanError.message)
      const { data: item, error: itemError } = scan ? await supabase.from("items").select("id,name,user_id,category,status,qr_active").eq("id", scan.item_id).maybeSingle() : { data: null, error: null }
      if (itemError) throw new Error(itemError.message)
      const userIds = [row.sender_id, scan?.scanned_by, item?.user_id].filter(Boolean) as string[]
      const { data: users, error: userError } = userIds.length ? await supabase.from("users").select("id,full_name,email,created_at").in("id", Array.from(new Set(userIds))) : { data: [], error: null }
      if (userError) throw new Error(userError.message)
      const userMap = new Map((users ?? []).map(user => [user.id, user])); const owner = item ? userMap.get(item.user_id) ?? null : null; const sender = row.sender_id ? userMap.get(row.sender_id) ?? null : null; const scanner = scan?.scanned_by ? userMap.get(scan.scanned_by) ?? null : null
      setMessage({ ...row, sender, scan: scan ?? null, item: item ?? null, owner, scanner } as AdminMessageDetail & { scanner?: typeof scanner })
    } catch (e) { setError(e instanceof Error ? e : new Error("메시지를 불러오지 못했습니다.")); setMessage(null) } finally { setLoading(false) }
  }, [messageId])
  useEffect(() => { void load() }, [load]); return { message, loading, error, reload: load }
}
