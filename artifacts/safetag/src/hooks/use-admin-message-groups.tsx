import { useCallback, useEffect, useState } from "react"
import { supabase } from "@/lib/supabase"

export const ADMIN_MESSAGE_GROUPS_PAGE_SIZE = 20

export type AdminMessageGroup = {
  item_id: string
  item_name: string
  message_count: number
  latest_message_id: string | null
  latest_message: string
  latest_message_at: string
  owner_id: string
  owner_name: string | null
  owner_email: string
  latest_sender_id: string | null
  latest_sender_name: string | null
  latest_sender_email: string | null
}

function isUuid(value: unknown): value is string {
  return typeof value === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value)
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
      const { data: rows, error: rpcError } = await supabase.rpc("admin_list_message_groups", {
        p_search: search.trim(),
        p_since: since,
        p_limit: ADMIN_MESSAGE_GROUPS_PAGE_SIZE,
        p_offset: page * ADMIN_MESSAGE_GROUPS_PAGE_SIZE,
      })
      if (rpcError) throw new Error(rpcError.message)
      const groups = (rows ?? []) as (AdminMessageGroup & { total_count?: number })[]
      const normalizedGroups = groups.map(({ total_count: _total, latest_message_id, ...group }) => ({
        ...group,
        latest_message_id: isUuid(latest_message_id) ? latest_message_id : null,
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
