import { useEffect } from "react"

let notificationsChannelSequence = 0
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { useAuth } from "@/hooks/use-auth"
import { fetchNotifications } from "@/lib/notifications"
import { supabase } from "@/lib/supabase"

export function useNotifications() {
  const { user } = useAuth()
  const queryClient = useQueryClient()

  useEffect(() => {
    if (!user?.id) return
    const queryKey = ["notifications", user.id] as const
    // Supabase reuses channels with the same topic. Use a unique topic per effect
    // so multiple hook instances and StrictMode remounts never mutate a subscribed channel.
    const channelTopic = `notifications-${user.id}-${++notificationsChannelSequence}`
    const channel = supabase
      .channel(channelTopic)
      .on("postgres_changes", {
        event: "*",
        schema: "public",
        table: "notifications",
        filter: `user_id=eq.${user.id}`,
      }, () => {
        void queryClient.invalidateQueries({ queryKey })
      })
      .subscribe()

    return () => { void supabase.removeChannel(channel) }
  }, [user?.id, queryClient])

  return useQuery({
    queryKey: ["notifications", user?.id],
    queryFn: fetchNotifications,
    enabled: !!user,
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
    refetchInterval: user ? 30000 : false,
    staleTime: 5000,
    retry: 2,
  })
}
