import { useEffect } from "react"
import { App } from "@capacitor/app"
import { Capacitor } from "@capacitor/core"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { useAuth } from "@/hooks/use-auth"
import { fetchNotifications } from "@/lib/notifications"
import { supabase } from "@/lib/supabase"

export function useNotifications() {
  const { user } = useAuth()
  const queryClient = useQueryClient()

  useEffect(() => {
    if (!user?.id) return

    let disposed = false
    let appStateListener: { remove: () => Promise<void> } | undefined
    const queryKey = ["notifications", user.id] as const

    const channel = supabase
      .channel(`notifications-${user.id}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "notifications",
          filter: `user_id=eq.${user.id}`,
        },
        () => {
          void queryClient.invalidateQueries({ queryKey })
        },
      )
      .subscribe((status) => {
        // Refresh immediately after Realtime reconnects so events missed while
        // the app was backgrounded are not left stale until the next poll.
        if (status === "SUBSCRIBED") {
          void queryClient.invalidateQueries({ queryKey })
        }
      })

    if (Capacitor.isNativePlatform()) {
      void App.addListener("appStateChange", ({ isActive }) => {
        if (isActive) {
          void queryClient.invalidateQueries({ queryKey })
        }
      }).then((listener) => {
        if (disposed) {
          void listener.remove()
        } else {
          appStateListener = listener
        }
      }).catch((error) => {
        console.warn("SafeTag notification resume listener unavailable", error)
      })
    }

    return () => {
      disposed = true
      void supabase.removeChannel(channel)
      if (appStateListener) void appStateListener.remove()
    }
  }, [user?.id, queryClient])

  return useQuery({
    queryKey: ["notifications", user?.id],
    queryFn: fetchNotifications,
    enabled: !!user?.id,
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
    refetchInterval: user?.id ? 30000 : false,
    staleTime: 5000,
    retry: 2,
  })
}
