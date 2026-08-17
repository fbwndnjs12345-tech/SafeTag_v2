import { useCallback, useEffect, useState } from "react"
import { supabase } from "@/lib/supabase"

export type AdminUser = { id: string; email: string; full_name: string | null; created_at: string }
export type AdminItem = { id: string; user_id: string; name: string; status: string; created_at: string }
export type AdminScan = { id: string; item_id: string; scanned_by: string | null; location: string | null; created_at: string }
export type AdminMessage = { id: string; scan_id: string; sender_id: string | null; content: string; created_at: string }

async function getError(error: { message: string } | null) {
  return error ? new Error(error.message) : null
}

export function useAdminUsers(limit?: number) {
  const [data, setData] = useState<AdminUser[]>([]); const [loading, setLoading] = useState(true); const [error, setError] = useState<Error | null>(null)
  const load = useCallback(async () => { setLoading(true); const q = supabase.from("users").select("id,email,full_name,created_at").order("created_at", { ascending: false }); if (limit) q.limit(limit); const { data, error } = await q; setData((data ?? []) as AdminUser[]); setError(await getError(error)); setLoading(false) }, [limit])
  useEffect(() => { void load() }, [load]); return { data, loading, error, reload: load }
}

export function useAdminItems(limit?: number) {
  const [data, setData] = useState<AdminItem[]>([]); const [loading, setLoading] = useState(true); const [error, setError] = useState<Error | null>(null)
  const load = useCallback(async () => { setLoading(true); const q = supabase.from("items").select("id,user_id,name,status,created_at").order("created_at", { ascending: false }); if (limit) q.limit(limit); const { data, error } = await q; setData((data ?? []) as AdminItem[]); setError(await getError(error)); setLoading(false) }, [limit])
  useEffect(() => { void load() }, [load]); return { data, loading, error, reload: load }
}

export function useAdminScans(limit?: number) {
  const [data, setData] = useState<AdminScan[]>([]); const [loading, setLoading] = useState(true); const [error, setError] = useState<Error | null>(null)
  const load = useCallback(async () => { setLoading(true); const q = supabase.from("scans").select("id,item_id,scanned_by,location,created_at").order("created_at", { ascending: false }); if (limit) q.limit(limit); const { data, error } = await q; setData((data ?? []) as AdminScan[]); setError(await getError(error)); setLoading(false) }, [limit])
  useEffect(() => { void load() }, [load]); return { data, loading, error, reload: load }
}

export function useAdminMessages(limit?: number) {
  const [data, setData] = useState<AdminMessage[]>([]); const [loading, setLoading] = useState(true); const [error, setError] = useState<Error | null>(null)
  const load = useCallback(async () => { setLoading(true); const q = supabase.from("messages").select("id,scan_id,sender_id,content,created_at").order("created_at", { ascending: false }); if (limit) q.limit(limit); const { data, error } = await q; setData((data ?? []) as AdminMessage[]); setError(await getError(error)); setLoading(false) }, [limit])
  useEffect(() => { void load() }, [load]); return { data, loading, error, reload: load }
}

export async function getAdminCount(table: "users" | "items" | "scans" | "messages") {
  const { count, error } = await supabase.from(table).select("id", { count: "exact", head: true })
  if (error) throw new Error(error.message)
  return count ?? 0
}
