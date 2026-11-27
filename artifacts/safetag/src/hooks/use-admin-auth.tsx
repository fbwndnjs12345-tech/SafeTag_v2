import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react"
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

const ADMIN_AUTH_TIMEOUT_MS = 8000
function withAdminAuthTimeout<T>(request: PromiseLike<T>, label: string): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = window.setTimeout(() => reject(new Error(`${label} 시간 초과`)), ADMIN_AUTH_TIMEOUT_MS)
    Promise.resolve(request).then(
      value => { window.clearTimeout(timer); resolve(value) },
      error => { window.clearTimeout(timer); reject(error) },
    )
  })
}

async function checkAdmin(): Promise<boolean> {
  try {
    const { data, error } = await withAdminAuthTimeout(supabase.rpc("is_safetag_admin"), "관리자 권한 확인")
    if (error) {
      console.error("Failed to verify SafeTag admin authorization", error)
      return false
    }
    return data === true
  } catch (error) {
    console.error("SafeTag admin authorization check failed", error)
    return false
  }
}

async function checkFinalAdmin(): Promise<boolean> {
  try {
    const { data, error } = await withAdminAuthTimeout(supabase.rpc("is_safetag_final_admin"), "최종 관리자 권한 확인")
    if (error) {
      console.error("Failed to verify SafeTag final-admin authorization", error)
      return false
    }
    return data === true
  } catch (error) {
    console.error("SafeTag final-admin authorization check failed", error)
    return false
  }
}

export function AdminAuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [isAdmin, setIsAdmin] = useState(false)
  const [isFinalAdmin, setIsFinalAdmin] = useState(false)
  const [loading, setLoading] = useState(true)
  const authCheckVersion = useRef(0)

  const refresh = async () => {
    const { data, error } = await withAdminAuthTimeout(supabase.auth.getSession(), "관리자 로그인 정보 확인")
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
      try {
        const { data, error } = await withAdminAuthTimeout(supabase.auth.getSession(), "관리자 로그인 정보 확인")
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
      } catch (error) {
        console.error("Failed to initialize SafeTag admin session", error)
        if (!mounted) return
        setSession(null)
        setIsAdmin(false)
        setIsFinalAdmin(false)
        setLoading(false)
      }
    }

    void initialize()

    const { data: listener } = supabase.auth.onAuthStateChange((event, newSession) => {
      if (!mounted) return
      setSession(newSession)
      // INITIAL_SESSION is handled by initialize(); token refresh does not
      // change identity or admin grants, so neither event should re-block UI.
      if (event === "INITIAL_SESSION" || event === "TOKEN_REFRESHED") return
      if (!newSession) {
        authCheckVersion.current += 1
        setIsAdmin(false)
        setIsFinalAdmin(false)
        setLoading(false)
        return
      }

      const version = ++authCheckVersion.current
      setLoading(true)
      window.setTimeout(() => {
        if (!mounted) return
        void (async () => {
          const authorized = await checkAdmin()
          if (!mounted || version !== authCheckVersion.current) return
          setIsAdmin(authorized)
          const finalAdmin = authorized ? await checkFinalAdmin() : false
          if (!mounted || version !== authCheckVersion.current) return
          setIsFinalAdmin(finalAdmin)
          setLoading(false)
        })()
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
