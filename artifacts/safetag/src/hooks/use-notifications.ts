import { useQuery } from "@tanstack/react-query"
import { useAuth } from "@/hooks/use-auth"
import { fetchNotifications } from "@/lib/notifications"

export function useNotifications() {
  const { user } = useAuth()

  return useQuery({
    queryKey: ["notifications", user?.id],
    queryFn: fetchNotifications,
    enabled: !!user,
    refetchOnWindowFocus: true,
  })
}
