import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { useCallback, useEffect, useState } from "react"
import { useAuth } from "@/hooks/use-auth"
import { supabase } from "@/lib/supabase"
import { useToast } from "@/hooks/use-toast"
import { fetchItems, fetchItem, fetchItemQuota, createItem, updateItem, deleteItem, updateItemStatus, setQrActive, fetchPublicItemByQrToken, type CreateItemInput, type UpdateItemInput } from "@/lib/items"
import { fetchQrStickerStatus } from "@/lib/stickers"
import { fetchMyItemTransfers } from "@/lib/transfers"
import type { ItemStatus } from "@/constants"
import { useQuery as useMessageQuery, useMutation as useMessageMutation } from "@tanstack/react-query"
import { fetchPublicMessagesByConversation, getFinderSession, getOrStartFinderConversation, sendFinderMessage, fetchOwnerMessageConversations, fetchOwnerMessages, sendOwnerMessage, markOwnerMessageRead, markOwnerConversationRead, markAllOwnerMessagesRead } from "@/lib/messages"

const ITEMS_KEY = ["items"] as const
let ownerMessageChannelSequence = 0

export function useItems() { const { user } = useAuth(); return useQuery({ queryKey: [...ITEMS_KEY, user?.id], queryFn: fetchItems, enabled: !!user }) }
export function useItemQuota() { const { user } = useAuth(); return useQuery({ queryKey: ["item-quota", user?.id], queryFn: fetchItemQuota, enabled: !!user, refetchOnWindowFocus: true }) }
export function useItemTransfers() { const { user } = useAuth(); return useQuery({ queryKey: ["item-transfers", user?.id], queryFn: fetchMyItemTransfers, enabled: !!user, refetchOnWindowFocus: true }) }
export function useItem(id: string | undefined) {
  const { user } = useAuth()
  return useQuery({
    queryKey: [...ITEMS_KEY, "detail", user?.id, id],
    queryFn: () => fetchItem(id as string),
    enabled: !!user && !!id,
  })
}
export function usePublicItem(qrToken: string | undefined) { return useQuery({ queryKey: ["public-item", qrToken], queryFn: () => fetchPublicItemByQrToken(qrToken as string), enabled: !!qrToken }) }
export function useQrStickerStatus(qrToken: string | undefined) { return useQuery({ queryKey: ["qr-sticker-status", qrToken], queryFn: () => fetchQrStickerStatus(qrToken as string), enabled: !!qrToken, retry: false }) }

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
    if (lookup.token) {
      setConversationToken(lookup.token); setRestored(true); setIsStarting(false); return
    }
    if (!lookup.storageAvailable) {
      setStorageBlocked(true); setIsStarting(false); return
    }
    if (!allowStart) {
      setRequiresExplicitStart(true); setIsStarting(false); return
    }
    setIsStarting(true)
    getOrStartFinderConversation(qrToken)
      .then(token => { if (!cancelled) setConversationToken(token) })
      .catch((error: unknown) => { if (!cancelled) setStartError(error instanceof Error ? error : new Error("대화를 시작하지 못했습니다.")) })
      .finally(() => { if (!cancelled) setIsStarting(false) })
    return () => { cancelled = true }
  }, [enabled, qrToken, allowStart])
  const startConversation = useCallback(async () => {
    if (!qrToken) return null
    setIsStarting(true); setStartError(null); setRequiresExplicitStart(false)
    try {
      const token = await getOrStartFinderConversation(qrToken)
      setConversationToken(token)
      return token
    } catch (error) {
      setRequiresExplicitStart(true)
      setStartError(error instanceof Error ? error : new Error("대화를 시작하지 못했습니다."))
      return null
    } finally {
      setIsStarting(false)
    }
  }, [qrToken])
  return { conversationToken, isStarting, startError, restored, storageBlocked, requiresExplicitStart, startConversation }
}
export function usePublicMessages(qrToken: string | undefined, conversationToken: string | null | undefined) { return useMessageQuery({ queryKey: ["public-messages", qrToken, conversationToken], queryFn: () => fetchPublicMessagesByConversation(qrToken as string, conversationToken as string), enabled: !!qrToken && !!conversationToken, refetchOnWindowFocus: true, refetchOnReconnect: true, refetchInterval: 10000 }) }
export function useSendFinderMessage(qrToken: string | undefined, conversationToken: string | null | undefined) { const queryClient = useQueryClient(); return useMessageMutation({ mutationFn: (message: string) => { if (!qrToken || !conversationToken) throw new Error("대화를 준비하지 못했습니다."); return sendFinderMessage(qrToken, conversationToken, message) }, onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["public-messages", qrToken, conversationToken] }) } }) }
export function useOwnerMessageConversations() {
  const { user } = useAuth()
  const queryClient = useQueryClient()
  useEffect(() => {
    if (!user?.id) return
    const channel = supabase
      .channel(`owner-message-list-${user.id}-${++ownerMessageChannelSequence}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "messages" }, () => {
        void queryClient.invalidateQueries({ queryKey: ["owner-message-conversations", user.id] })
      })
      .subscribe()
    return () => { void supabase.removeChannel(channel) }
  }, [user?.id, queryClient])
  return useMessageQuery({
    queryKey: ["owner-message-conversations", user?.id],
    queryFn: fetchOwnerMessageConversations,
    enabled: !!user,
    refetchOnWindowFocus: true,
    refetchInterval: 30000,
  })
}
export function useOwnerMessages(conversationId: string | undefined) {
  const { user } = useAuth()
  const queryClient = useQueryClient()
  useEffect(() => {
    if (!user?.id || !conversationId) return
    const channel = supabase
      .channel(`owner-messages-${user.id}-${conversationId}-${++ownerMessageChannelSequence}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "messages", filter: `scan_id=eq.${conversationId}` }, () => {
        void queryClient.invalidateQueries({ queryKey: ["owner-messages", user.id, conversationId] })
        void queryClient.invalidateQueries({ queryKey: ["owner-message-conversations", user.id] })
      })
      .subscribe()
    return () => { void supabase.removeChannel(channel) }
  }, [user?.id, conversationId, queryClient])
  return useMessageQuery({
    queryKey: ["owner-messages", user?.id, conversationId],
    queryFn: () => fetchOwnerMessages(conversationId as string),
    enabled: !!user && !!conversationId,
    retry: false,
    refetchOnWindowFocus: true,
    refetchInterval: 15000,
  })
}
export function useMarkOwnerMessageRead() { const queryClient = useQueryClient(); return useMessageMutation({ mutationFn: markOwnerMessageRead, onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["owner-messages"] }); queryClient.invalidateQueries({ queryKey: ["owner-message-conversations"] }) } }) }
export function useMarkOwnerConversationRead() { const queryClient = useQueryClient(); return useMessageMutation({ mutationFn: markOwnerConversationRead, onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["owner-messages"] }); queryClient.invalidateQueries({ queryKey: ["owner-message-conversations"] }) } }) }
export function useMarkAllOwnerMessagesRead() { const queryClient = useQueryClient(); return useMessageMutation({ mutationFn: markAllOwnerMessagesRead, onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["owner-messages"] }); queryClient.invalidateQueries({ queryKey: ["owner-message-conversations"] }) } }) }
export function useSendOwnerMessage(conversationId: string | undefined) { const queryClient = useQueryClient(); return useMessageMutation({ mutationFn: (message: string) => { if (!conversationId) throw new Error("대화를 선택해주세요."); return sendOwnerMessage(conversationId, message) }, onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["owner-messages"] }); queryClient.invalidateQueries({ queryKey: ["owner-message-conversations"] }) } }) }

export function useCreateItem() { const { user } = useAuth(); const { toast } = useToast(); const queryClient = useQueryClient(); return useMutation({ mutationFn: (input: Omit<CreateItemInput, "userId">) => { if (!user) throw new Error("로그인이 필요합니다."); return createItem({ ...input, userId: user.id }) }, onSuccess: (item) => { queryClient.invalidateQueries({ queryKey: ITEMS_KEY }); queryClient.invalidateQueries({ queryKey: ["item-quota", user?.id] }); toast({ title: "물건이 등록되었습니다!", description: `${item.name}의 전용 QR 코드가 발급되었습니다.` }) }, onError: (error: Error) => { toast({ title: "등록에 실패했습니다.", description: error.message || "잠시 후 다시 시도해주세요.", variant: "destructive" }) } }) }
export function useUpdateItem() { const { user } = useAuth(); const { toast } = useToast(); const queryClient = useQueryClient(); return useMutation({ mutationFn: (input: UpdateItemInput) => updateItem(input), onSuccess: (item) => { queryClient.invalidateQueries({ queryKey: ITEMS_KEY }); queryClient.invalidateQueries({ queryKey: [...ITEMS_KEY, "detail", user?.id, item.id] }); toast({ title: "물건 정보가 수정되었습니다." }) }, onError: (error: Error) => { toast({ title: "수정에 실패했습니다.", description: error.message, variant: "destructive" }) } }) }
export function useDeleteItem() { const { toast } = useToast(); const queryClient = useQueryClient(); return useMutation({ mutationFn: deleteItem, onSuccess: () => { queryClient.invalidateQueries({ queryKey: ITEMS_KEY }); queryClient.invalidateQueries({ queryKey: ["item-quota"] }); toast({ title: "물건이 삭제되었습니다." }) }, onError: (error: Error) => { toast({ title: "삭제에 실패했습니다.", description: error.message, variant: "destructive" }) } }) }
export function useUpdateItemStatus() { const { user } = useAuth(); const { toast } = useToast(); const queryClient = useQueryClient(); return useMutation({ mutationFn: ({ id, status }: { id: string; status: ItemStatus }) => updateItemStatus(id, status), onSuccess: (item) => { queryClient.invalidateQueries({ queryKey: ITEMS_KEY }); queryClient.invalidateQueries({ queryKey: [...ITEMS_KEY, "detail", user?.id, item.id] }); toast({ title: "상태가 변경되었습니다." }) }, onError: (error: Error) => { toast({ title: "상태 변경에 실패했습니다.", description: error.message, variant: "destructive" }) } }) }
export function useSetQrActive() { const { toast } = useToast(); const queryClient = useQueryClient(); return useMutation({ mutationFn: ({ id, active }: { id: string; active: boolean }) => setQrActive(id, active), onSuccess: (item) => { queryClient.invalidateQueries({ queryKey: ITEMS_KEY }); toast({ title: item.qrActive ? "QR코드가 활성화되었습니다." : "QR코드가 비활성화되었습니다." }) }, onError: (error: Error) => { toast({ title: "QR코드 상태 변경에 실패했습니다.", description: error.message, variant: "destructive" }) } }) }
