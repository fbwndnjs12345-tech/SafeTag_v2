import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useAuth } from "@/hooks/use-auth"
import { cancelItemShare, fetchItemMembers, fetchMyItemShareRequests, fetchMySharedItems, removeItemMember, requestItemShare, respondItemShare } from "@/lib/item-sharing"

export function useItemShareRequests() {
  const { user } = useAuth()
  return useQuery({ queryKey: ["item-share-requests", user?.id], queryFn: fetchMyItemShareRequests, enabled: !!user, refetchOnWindowFocus: true })
}

export function useItemMembers(itemId: string | undefined) {
  return useQuery({ queryKey: ["item-members", itemId], queryFn: () => fetchItemMembers(itemId as string), enabled: !!itemId, refetchOnWindowFocus: true })
}

export function useMySharedItems() {
  const { user } = useAuth()
  return useQuery({ queryKey: ["shared-items", user?.id], queryFn: fetchMySharedItems, enabled: !!user, refetchOnWindowFocus: true })
}

export function useRequestItemShare() {
  const queryClient = useQueryClient()
  return useMutation({ mutationFn: ({ itemId, email }: { itemId: string; email: string }) => requestItemShare(itemId, email), onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["item-share-requests"] }); queryClient.invalidateQueries({ queryKey: ["notifications"] }) } })
}

export function useRespondItemShare() {
  const queryClient = useQueryClient()
  return useMutation({ mutationFn: ({ requestId, accept }: { requestId: string; accept: boolean }) => respondItemShare(requestId, accept), onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["item-share-requests"] }); queryClient.invalidateQueries({ queryKey: ["item-members"] }); queryClient.invalidateQueries({ queryKey: ["shared-items"] }); queryClient.invalidateQueries({ queryKey: ["notifications"] }); queryClient.invalidateQueries({ queryKey: ["items"] }) } })
}

export function useCancelItemShare() {
  const queryClient = useQueryClient()
  return useMutation({ mutationFn: cancelItemShare, onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["item-share-requests"] }) } })
}

export function useRemoveItemMember() {
  const queryClient = useQueryClient()
  return useMutation({ mutationFn: ({ itemId, memberId }: { itemId: string; memberId: string }) => removeItemMember(itemId, memberId), onSuccess: (_data, variables) => { queryClient.invalidateQueries({ queryKey: ["item-members", variables.itemId] }); queryClient.invalidateQueries({ queryKey: ["shared-items"] }) } })
}
