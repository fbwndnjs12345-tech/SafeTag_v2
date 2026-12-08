import { useCallback, useEffect, useState } from "react"
import { supabase } from "@/lib/supabase"

export const ADMIN_MESSAGE_GROUPS_PAGE_SIZE = 15

export type AdminMessageSenderMessage = {
  id: string
  item_id: string
  scan_id: string
  is_blocked: boolean
  has_report: boolean
  has_location: boolean
  item_name: string
  content: string
  created_at: string
}

export type AdminMessageGroup = {
  group_key: string
  sender_id: string | null
  sender_name: string | null
  sender_email: string | null
  message_count: number
  latest_message_id: string | null
  latest_message_at: string
  messages: AdminMessageSenderMessage[]
}

function isUuid(value: unknown): value is string {
  return typeof value === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value)
}

function normalizeMessages(value: unknown): AdminMessageSenderMessage[] {
  if (!Array.isArray(value)) return []
  return value.flatMap((message) => {
    if (!message || typeof message !== "object") return []
    const row = message as Record<string, unknown>
    if (!isUuid(row.id) || !isUuid(row.item_id) || !isUuid(row.scan_id) || typeof row.item_name !== "string" || typeof row.content !== "string" || typeof row.created_at !== "string") return []
    return [{
      id: row.id,
      item_id: row.item_id,
      scan_id: row.scan_id,
      is_blocked: row.is_blocked === true,
      has_report: row.has_report === true,
      has_location: row.has_location === true,
      item_name: row.item_name,
      content: row.content,
      created_at: row.created_at,
    }]
  })
}

export function useAdminMessageGroups(page: number, search: string, dateRange: string) {
  const [data, setData] = useState<AdminMessageGroup[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<Error | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const since = dateRange === "all" ? null : (() => {
        const start = new Date()
        if (dateRange === "today") start.setHours(0, 0, 0, 0)
        else start.setDate(start.getDate() - (dateRange === "7d" ? 7 : 30))
        return start.toISOString()
      })()
      const { data: rows, error: rpcError } = await supabase.rpc("admin_list_message_sender_groups", {
        p_search: search.trim(),
        p_since: since,
        p_limit: ADMIN_MESSAGE_GROUPS_PAGE_SIZE,
        p_offset: page * ADMIN_MESSAGE_GROUPS_PAGE_SIZE,
      })
      if (rpcError) throw new Error(rpcError.message)
      const groups = (rows ?? []) as Array<AdminMessageGroup & { total_count?: number }>
      const normalizedGroups = groups.map(({ total_count: _total, group_key, sender_id, latest_message_id, messages, ...group }) => ({
        group_key: typeof group_key === "string" ? group_key : (isUuid(sender_id) ? sender_id : "guest:unknown"),
        ...group,
        sender_id: isUuid(sender_id) ? sender_id : null,
        latest_message_id: isUuid(latest_message_id) ? latest_message_id : null,
        messages: normalizeMessages(messages),
      }))
      setData(normalizedGroups)
      setTotal(Number(groups[0]?.total_count ?? 0))
    } catch (e) {
      setData([])
      setTotal(0)
      setError(e instanceof Error ? e : new Error("메시지 그룹을 불러오지 못했습니다."))
    } finally {
      setLoading(false)
    }
  }, [page, search, dateRange])

  useEffect(() => { void load() }, [load])
  return { data, total, loading, error, reload: load }
}
