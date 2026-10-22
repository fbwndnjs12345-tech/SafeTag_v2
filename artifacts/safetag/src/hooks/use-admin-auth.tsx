import { createContext, useContext, useEffect, useState, type ReactNode } from "react"
import type { Session, User as SupabaseUser } from "@supabase/supabase-js"
import { supabase } from "@/lib/supabase"

type AdminOAuthProvider = "google" | "kakao" | "naver"

interface AdminAuthContextValue {
  user: SupabaseUser | null
  session: Session | null
  loading: boolean
  isAdmin: boolean
  isFinalAdmin: boolean
  isMaintenanceController: boolean
  signInWithGoogle: () => Promise<{ error: Error | null }>
  signInWithKakao: () => Promise<{ error: Error | null }>
  signInWithNaver: () => Promise<{ error: Error | null }>
  signOut: () => Promise<{ error: Error | null }>
  refresh: () => Promise<boolean>
}

const AdminAuthContext = createContext<AdminAuthContextValue | undefined>(undefined)

async function checkAdmin(): Promise<boolean> {
  const { data, error } = await supabase.rpc("is_safetag_admin")
  if (error) {
    console.error("Failed to verify SafeTag admin authorization", error)
    return false
  }
  return data === true
}

async function checkFinalAdmin(): Promise<boolean> {
  const { data, error } = await supabase.rpc("is_safetag_final_admin")
  if (error) {
    console.error("Failed to verify SafeTag final-admin authorization", error)
    return false
  }
  return data === true
}

export function AdminAuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [isAdmin, setIsAdmin] = useState(false)
  const [isFinalAdmin, setIsFinalAdmin] = useState(false)
  const [loading, setLoading] = useState(true)

  const refresh = async () => {
    const { data, error } = await supabase.auth.getSession()
    if (error || !data.session) {
      setSession(null)
      setIsAdmin(false)
      setIsFinalAdmin(false)
      return false
    }

    setSession(data.session)
    const [authorized, finalAdmin] = await Promise.all([checkAdmin(), checkFinalAdmin()])
    setIsAdmin(authorized)
    setIsFinalAdmin(finalAdmin)
    return authorized
  }

  useEffect(() => {
    let mounted = true

    const initialize = async () => {
      const { data, error } = await supabase.auth.getSession()
      if (!mounted) return

      if (error || !data.session) {
        setSession(null)
        setIsAdmin(false)
        setIsFinalAdmin(false)
        setLoading(false)
        return
      }

      setSession(data.session)
      const [authorized, finalAdmin] = await Promise.all([checkAdmin(), checkFinalAdmin()])
      if (!mounted) return
      setIsAdmin(authorized)
      setIsFinalAdmin(finalAdmin)
      setLoading(false)
    }

    void initialize()

    const { data: listener } = supabase.auth.onAuthStateChange((_, newSession) => {
      if (!mounted) return
      setSession(newSession)
      if (!newSession) {
        setIsAdmin(false)
        setIsFinalAdmin(false)
        setLoading(false)
        return
      }

      setLoading(true)
      window.setTimeout(() => {
        if (!mounted) return
        void checkAdmin().then(async (authorized) => {
          if (!mounted) return
          setIsAdmin(authorized)
          const finalAdmin = authorized ? await checkFinalAdmin() : false
          if (!mounted) return
          setIsFinalAdmin(finalAdmin)
          setLoading(false)
        })
      }, 0)
    })

    return () => {
      mounted = false
      listener.subscription.unsubscribe()
    }
  }, [])

  const signInWithProvider = async (provider: AdminOAuthProvider) => {
    const redirectTo = `${window.location.origin}${import.meta.env.BASE_URL}admin`
    const oauthProvider = provider === "naver" ? "custom:naver" : provider
    const { error } = await supabase.auth.signInWithOAuth({
      provider: oauthProvider as "google" | "kakao" | "custom:naver",
      options: { redirectTo },
    })
    return { error: error ? new Error(error.message) : null }
  }

  const signInWithGoogle = () => signInWithProvider("google")
  const signInWithKakao = () => signInWithProvider("kakao")
  const signInWithNaver = () => signInWithProvider("naver")

  const signOut = async () => {
    const { error } = await supabase.auth.signOut()
    if (!error) {
      setSession(null)
      setIsAdmin(false)
      setIsFinalAdmin(false)
    }
    return { error: error ? new Error(error.message) : null }
  }

  const currentUser = session?.user ?? null

  return (
    <AdminAuthContext.Provider
      value={{
        user: currentUser,
        session,
        loading,
        isAdmin,
        isFinalAdmin,
        isMaintenanceController: isFinalAdmin,
        signInWithGoogle,
        signInWithKakao,
        signInWithNaver,
        signOut,
        refresh,
      }}
    >
      {children}
    </AdminAuthContext.Provider>
  )
}

export function useAdminAuth() {
  const context = useContext(AdminAuthContext)
  if (!context) throw new Error("useAdminAuth must be used within AdminAuthProvider")
  return context
}
