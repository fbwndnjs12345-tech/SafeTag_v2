import { useCallback, useEffect, useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import type { User } from "@supabase/supabase-js"
import { supabase } from "@/lib/supabase"
import type { PublicItem, Message } from "@/types"
import { fetchPublicMessagesByConversation, getFinderSession, getOrStartFinderConversation, sendFinderMessage } from "@/lib/messages"

type FinderStickerStatus = "available" | "reserved" | "delivered" | "registered" | "retired" | null

async function fetchFinderPublicItem(qrToken: string): Promise<PublicItem | null> {
  const { data, error } = await supabase.rpc("get_public_item_by_qr_token", { p_qr_token: qrToken })
  if (error) throw new Error(error.message)
  const row = (data as Array<{ id: string; name: string; description: string | null; category: string | null; status: string; image_url: string | null }> | null)?.[0]
  if (!row) return null
  return {
    id: row.id,
    name: row.name,
    description: row.description ?? "",
    category: (row.category ?? "other") as PublicItem["category"],
    status: row.status as PublicItem["status"],
    imageUrl: row.image_url ?? undefined,
  }
}

async function fetchFinderStickerStatus(qrToken: string): Promise<FinderStickerStatus> {
  const { data, error } = await supabase.rpc("get_public_qr_sticker_status", { p_qr_token: qrToken })
  if (error) throw new Error(error.message)
  return (data ?? null) as FinderStickerStatus
}

export function useFinderIdentity() {
  const [user, setUser] = useState<User | null>(null)
  const [ownedItems, setOwnedItems] = useState<Array<{ id: string }>>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  useEffect(() => {
    let live = true
    const loadOwnedItems = async (userId: string) => {
      const { data: rows, error: queryError } = await supabase.from("items").select("id").eq("user_id", userId)
      if (live && !queryError) setOwnedItems((rows ?? []) as Array<{ id: string }>)
      return !queryError
    }
    const loadInitialUser = async () => {
      try {
        const { data, error: authError } = await supabase.auth.getUser()
        if (!live) return
        if (authError) throw authError
        setUser(data.user)
        if (data.user) {
          const ok = await loadOwnedItems(data.user.id)
          if (live && !ok) setError(true)
        } else setOwnedItems([])
      } catch {
        if (live) setError(true)
      } finally {
        if (live) setLoading(false)
      }
    }
    void loadInitialUser()
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      const nextUser = session?.user ?? null
      setLoading(true)
      setError(false)
      setUser(nextUser)
      if (nextUser) void loadOwnedItems(nextUser.id).then(ok => { if (live && !ok) setError(true) }).finally(() => { if (live) setLoading(false) })
      else { setOwnedItems([]); setLoading(false) }
    })
    return () => { live = false; listener.subscription.unsubscribe() }
  }, [])
  return { user, ownedItems, loading, error }
}

export function usePublicItem(qrToken: string | undefined) {
  return useQuery<PublicItem | null>({ queryKey: ["public-item", qrToken], queryFn: () => fetchFinderPublicItem(qrToken as string), enabled: !!qrToken })
}
export function useQrStickerStatus(qrToken: string | undefined) {
  return useQuery<FinderStickerStatus>({ queryKey: ["qr-sticker-status", qrToken], queryFn: () => fetchFinderStickerStatus(qrToken as string), enabled: !!qrToken, retry: false })
}
export function useFinderConversationToken(qrToken: string | undefined, enabled: boolean, allowStart = true) {
  const [conversationToken, setConversationToken] = useState<string | null>(null)
  const [isStarting, setIsStarting] = useState(false)
  const [startError, setStartError] = useState<Error | null>(null)
  const [restored, setRestored] = useState(false)
  const [storageBlocked, setStorageBlocked] = useState(false)
  const [requiresExplicitStart, setRequiresExplicitStart] = useState(false)
  useEffect(() => {
    let cancelled = false
    setConversationToken(null); setStartError(null); setRestored(false); setStorageBlocked(false); setRequiresExplicitStart(false)
    if (!enabled || !qrToken) { setIsStarting(false); return }
    const lookup = getFinderSession(qrToken)
    if (lookup.token) { setConversationToken(lookup.token); setRestored(true); setIsStarting(false); return }
    if (!lookup.storageAvailable) { setStorageBlocked(true); setIsStarting(false); return }
    if (!allowStart) { setRequiresExplicitStart(true); setIsStarting(false); return }
    setIsStarting(true)
    getOrStartFinderConversation(qrToken).then(token => { if (!cancelled) setConversationToken(token) }).catch((error: unknown) => { if (!cancelled) setStartError(error instanceof Error ? error : new Error("대화를 시작하지 못했습니다.")) }).finally(() => { if (!cancelled) setIsStarting(false) })
    return () => { cancelled = true }
  }, [enabled, qrToken, allowStart])
  const startConversation = useCallback(async () => {
    if (!qrToken) return null
    setIsStarting(true); setStartError(null); setRequiresExplicitStart(false)
    try { const token = await getOrStartFinderConversation(qrToken); setConversationToken(token); return token }
    catch (error) { setRequiresExplicitStart(true); setStartError(error instanceof Error ? error : new Error("대화를 시작하지 못했습니다.")); return null }
    finally { setIsStarting(false) }
  }, [qrToken])
  return { conversationToken, isStarting, startError, restored, storageBlocked, requiresExplicitStart, startConversation }
}
export function usePublicMessages(qrToken: string | undefined, conversationToken: string | null | undefined) {
  return useQuery<Message[]>({ queryKey: ["public-messages", qrToken, conversationToken], queryFn: () => fetchPublicMessagesByConversation(qrToken as string, conversationToken as string), enabled: !!qrToken && !!conversationToken, refetchOnWindowFocus: true, refetchOnReconnect: true, refetchInterval: 10000 })
}
export function useSendFinderMessage(qrToken: string | undefined, conversationToken: string | null | undefined) {
  const queryClient = useQueryClient()
  return useMutation({ mutationFn: (message: string) => { if (!qrToken || !conversationToken) throw new Error("대화를 준비하지 못했습니다."); return sendFinderMessage(qrToken, conversationToken, message) }, onSuccess: () => { void queryClient.invalidateQueries({ queryKey: ["public-messages", qrToken, conversationToken] }) } })
}
