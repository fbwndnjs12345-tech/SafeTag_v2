import { useCallback, useEffect, useRef, useState } from "react"
import { supabase } from "@/lib/supabase"

export const ADMIN_ADMINS_PAGE_SIZE = 20

export type AdminRow = {
  user_id: string
  email: string
  full_name: string | null
  avatar_url: string | null
  admin_created_at: string
  is_active: boolean
  is_final_admin: boolean
}
type Candidate = { user_id: string; email: string; full_name: string | null; avatar_url: string | null; is_active: boolean }

function toError(error: unknown, fallback: string) {
  return error instanceof Error ? error : new Error(fallback)
}

export function useAdminAdminsPage(page: number, search: string) {
  const [data, setData] = useState<AdminRow[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<Error | null>(null)
  const requestId = useRef(0)

  const load = useCallback(async () => {
    const currentRequest = ++requestId.current
    setLoading(true)
    setError(null)

    try {
      const { data: rows, error: queryError } = await supabase.rpc("admin_list_admins", {
        p_search: search.trim(),
        p_limit: ADMIN_ADMINS_PAGE_SIZE,
        p_offset: page * ADMIN_ADMINS_PAGE_SIZE,
      })
      if (queryError) throw new Error(queryError.message)
      if (currentRequest !== requestId.current) return

      const admins = (rows ?? []) as (AdminRow & { total_count?: number })[]
      setData(admins.map(({ total_count: _total, ...row }) => row))
      setTotal(Number(admins[0]?.total_count ?? 0))
    } catch (err) {
      if (currentRequest !== requestId.current) return
      setData([])
      setTotal(0)
      setError(toError(err, "관리자 목록을 불러오지 못했습니다."))
    } finally {
      if (currentRequest === requestId.current) setLoading(false)
    }
  }, [page, search])

  useEffect(() => {
    void load()
    return () => { requestId.current += 1 }
  }, [load])

  return { data, total, loading, error, reload: load }
}

export function useAdminUserCandidates(search: string) {
  const [data, setData] = useState<Candidate[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<Error | null>(null)
  const requestId = useRef(0)

  const load = useCallback(async () => {
    const term = search.trim()
    const currentRequest = ++requestId.current

    if (!term) {
      setData([])
      setError(null)
      setLoading(false)
      return
    }

    setLoading(true)
    setError(null)
    try {
      const { data: rows, error: queryError } = await supabase.rpc("admin_search_users", {
        p_search: term,
        p_limit: 10,
      })
      if (queryError) throw new Error(queryError.message)
      if (currentRequest === requestId.current) setData((rows ?? []) as Candidate[])
    } catch (err) {
      if (currentRequest !== requestId.current) return
      setData([])
      setError(toError(err, "사용자를 검색하지 못했습니다."))
    } finally {
      if (currentRequest === requestId.current) setLoading(false)
    }
  }, [search])

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 250)
    return () => {
      window.clearTimeout(timer)
      requestId.current += 1
    }
  }, [load])

  return { data, loading, error, reload: load }
}
