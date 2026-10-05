import { useEffect } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { useAuth } from "@/hooks/use-auth"
import { fetchNotifications } from "@/lib/notifications"
import { supabase } from "@/lib/supabase"

export function useNotifications(){
  const {user}=useAuth(); const queryClient=useQueryClient()
  useEffect(()=>{if(!user?.id)return;const channel=supabase.channel("notifications-"+user.id).on("postgres_changes",{event:"*",schema:"public",table:"notifications",filter:"user_id=eq."+user.id},()=>{void queryClient.invalidateQueries({queryKey:["notifications",user.id]})}).subscribe();return()=>{void supabase.removeChannel(channel)}},[user?.id,queryClient])
  return useQuery({queryKey:["notifications",user?.id],queryFn:fetchNotifications,enabled:!!user,refetchOnWindowFocus:true,staleTime:10000})
}
