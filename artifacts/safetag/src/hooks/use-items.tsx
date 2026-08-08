import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { useAuth } from "@/hooks/use-auth"
import { useToast } from "@/hooks/use-toast"
import {
  fetchItems,
  fetchItem,
  createItem,
  deleteItem,
  updateItemStatus,
  regenerateQrToken,
  setQrActive,
  fetchPublicItemByQrToken,
  type CreateItemInput,
} from "@/lib/items"
import type { ItemStatus } from "@/constants"
import { useQuery as useMessageQuery, useMutation as useMessageMutation } from "@tanstack/react-query"
import {
  fetchPublicMessagesByQrToken,
  sendFinderMessage,
  fetchOwnerMessageConversations,
  fetchOwnerMessages,
  sendOwnerMessage,
} from "@/lib/messages"

const ITEMS_KEY = ["items"] as const

/** Every item owned by the signed-in user. Only fetches once a user is known. */
export function useItems() {
  const { user } = useAuth()
  return useQuery({
    queryKey: [...ITEMS_KEY, user?.id],
    queryFn: fetchItems,
    enabled: !!user,
  })
}

export function useItem(id: string | undefined) {
  return useQuery({
    queryKey: [...ITEMS_KEY, "detail", id],
    queryFn: () => fetchItem(id as string),
    enabled: !!id,
  })
}

/**
 * Public, unauthenticated lookup for the `/scan/:qrToken` page. No `useAuth`
 * dependency — this must work for a finder who isn't signed in at all.
 */
export function usePublicItem(qrToken: string | undefined) {
  return useQuery({
    queryKey: ["public-item", qrToken],
    queryFn: () => fetchPublicItemByQrToken(qrToken as string),
    enabled: !!qrToken,
    retry: false,
  })
}

export function usePublicMessages(qrToken: string | undefined) {
  return useMessageQuery({
    queryKey: ["public-messages", qrToken],
    queryFn: () => fetchPublicMessagesByQrToken(qrToken as string),
    enabled: !!qrToken,
    retry: false,
  })
}

export function useSendFinderMessage(qrToken: string | undefined) {
  const queryClient = useQueryClient()
  return useMessageMutation({
    mutationFn: (message: string) => {
      if (!qrToken) throw new Error("유효하지 않은 QR 코드입니다.")
      return sendFinderMessage(qrToken, message)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["public-messages", qrToken] })
    },
  })
}

export function useOwnerMessageConversations() {
  const { user } = useAuth()
  return useMessageQuery({
    queryKey: ["owner-message-conversations", user?.id],
    queryFn: fetchOwnerMessageConversations,
    enabled: !!user,
    refetchOnWindowFocus: true,
  })
}

export function useOwnerMessages(itemId: string | undefined) {
  const { user } = useAuth()
  return useMessageQuery({
    queryKey: ["owner-messages", user?.id, itemId],
    queryFn: () => fetchOwnerMessages(itemId as string),
    enabled: !!user && !!itemId,
    retry: false,
    refetchOnWindowFocus: true,
  })
}

export function useSendOwnerMessage(itemId: string | undefined) {
  const queryClient = useQueryClient()
  return useMessageMutation({
    mutationFn: (message: string) => {
      if (!itemId) throw new Error("대화를 선택해주세요.")
      return sendOwnerMessage(itemId, message)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["owner-messages"] })
      queryClient.invalidateQueries({ queryKey: ["owner-message-conversations"] })
    },
  })
}

export function useCreateItem() {
  const { user } = useAuth()
  const { toast } = useToast()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (input: Omit<CreateItemInput, "userId">) => {
      if (!user) throw new Error("로그인이 필요합니다.")
      return createItem({ ...input, userId: user.id })
    },
    onSuccess: (item) => {
      queryClient.invalidateQueries({ queryKey: ITEMS_KEY })
      toast({
        title: "물건이 등록되었습니다!",
        description: `${item.name} QR코드가 생성되었습니다.`,
      })
    },
    onError: (error: Error) => {
      toast({
        title: "등록에 실패했습니다.",
        description: error.message || "잠시 후 다시 시도해주세요.",
        variant: "destructive",
      })
    },
  })
}

export function useDeleteItem() {
  const { toast } = useToast()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: deleteItem,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ITEMS_KEY })
      toast({ title: "물건이 삭제되었습니다." })
    },
    onError: (error: Error) => {
      toast({
        title: "삭제에 실패했습니다.",
        description: error.message,
        variant: "destructive",
      })
    },
  })
}

export function useUpdateItemStatus() {
  const { toast } = useToast()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: ItemStatus }) => updateItemStatus(id, status),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ITEMS_KEY })
    },
    onError: (error: Error) => {
      toast({
        title: "상태 변경에 실패했습니다.",
        description: error.message,
        variant: "destructive",
      })
    },
  })
}

export function useRegenerateQrToken() {
  const { toast } = useToast()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: regenerateQrToken,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ITEMS_KEY })
      toast({ title: "새 QR코드가 생성되었습니다.", description: "이전 QR코드는 더 이상 사용할 수 없습니다." })
    },
    onError: (error: Error) => {
      toast({
        title: "QR코드 재생성에 실패했습니다.",
        description: error.message,
        variant: "destructive",
      })
    },
  })
}

export function useSetQrActive() {
  const { toast } = useToast()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, active }: { id: string; active: boolean }) => setQrActive(id, active),
    onSuccess: (item) => {
      queryClient.invalidateQueries({ queryKey: ITEMS_KEY })
      toast({ title: item.qrActive ? "QR코드가 활성화되었습니다." : "QR코드가 비활성화되었습니다." })
    },
    onError: (error: Error) => {
      toast({
        title: "QR코드 상태 변경에 실패했습니다.",
        description: error.message,
        variant: "destructive",
      })
    },
  })
}
