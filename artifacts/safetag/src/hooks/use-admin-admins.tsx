import { useCallback, useEffect, useState } from "react"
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

export function useAdminAdminsPage(page: number, search: string) {
  const [data, setData] = useState<AdminRow[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<Error | null>(null)
  const load = useCallback(async () => {
    setLoading(true); setError(null)
    const { data: rows, error } = await supabase.rpc("admin_list_admins", { p_search: search.trim(), p_limit: ADMIN_ADMINS_PAGE_SIZE, p_offset: page * ADMIN_ADMINS_PAGE_SIZE })
    if (error) { setData([]); setTotal(0); setError(new Error(error.message)); setLoading(false); return }
    const admins = (rows ?? []) as (AdminRow & { total_count?: number })[]
    setData(admins.map(({ total_count: _total, ...row }) => row))
    setTotal(Number(admins[0]?.total_count ?? 0))
    setLoading(false)
  }, [page, search])
  useEffect(() => { void load() }, [load])
  return { data, total, loading, error, reload: load }
}

export function useAdminUserCandidates(search: string) {
  const [data, setData] = useState<Candidate[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<Error | null>(null)
  const load = useCallback(async () => {
    if (!search.trim()) { setData([]); setError(null); setLoading(false); return }
    setLoading(true); setError(null)
    const { data: rows, error } = await supabase.rpc("admin_search_users", { p_search: search.trim(), p_limit: 10 })
    if (error) { setData([]); setError(new Error(error.message)); setLoading(false); return }
    setData((rows ?? []) as Candidate[])
    setLoading(false)
  }, [search])
  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 250)
    return () => window.clearTimeout(timer)
  }, [load])
  return { data, loading, error, reload: load }
}
