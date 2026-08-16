import { createContext, useContext, useEffect, useState, type ReactNode } from "react"
import type { Session, User as SupabaseUser } from "@supabase/supabase-js"
import { supabase } from "@/lib/supabase"
import { useToast } from "@/hooks/use-toast"

interface AuthContextValue {
  session: Session | null
  user: SupabaseUser | null
  /** True while the initial session is being loaded from Supabase. */
  loading: boolean
  signInWithGoogle: () => Promise<void>
  signInWithKakao: () => Promise<void>
  signOut: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [loading, setLoading] = useState(true)
  const { toast } = useToast()

  useEffect(() => {
    let mounted = true

    // Load whatever session already exists (persisted in localStorage by supabase-js,
    // or present in the URL right after an OAuth redirect).
    supabase.auth
      .getSession()
      .then(({ data, error }) => {
        if (!mounted) return
        if (error) {
          console.error("Failed to load Supabase session", error)
          toast({
            title: "세션을 불러오지 못했습니다.",
            description: "다시 로그인해주세요.",
            variant: "destructive",
          })
        }
        setSession(data.session ?? null)
        setLoading(false)
      })
      .catch((error) => {
        if (!mounted) return
        console.error("Unexpected error loading Supabase session", error)
        setLoading(false)
      })

    // Keep session state in sync across sign-in, sign-out, and token refresh events.
    const { data: listener } = supabase.auth.onAuthStateChange((_event, newSession) => {
      if (!mounted) return
      setSession(newSession)
      setLoading(false)
    })

    return () => {
      mounted = false
      listener.subscription.unsubscribe()
    }
  }, [toast])

  const signInWithGoogle = async () => {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        // Send users straight back into the dashboard once Google + Supabase finish the handshake.
        redirectTo: `${window.location.origin}${import.meta.env.BASE_URL}dashboard`,
      },
    })
    if (error) {
      console.error("Google sign-in failed", error)
      toast({
        title: "로그인에 실패했습니다.",
        description: error.message,
        variant: "destructive",
      })
    }
  }

  const signInWithKakao = async () => {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "kakao",
      options: {
        // Reuse the exact same callback flow as Google so Supabase creates the session
        // and the existing AuthProvider/dashboard routing handles the rest.
        redirectTo: `${window.location.origin}${import.meta.env.BASE_URL}dashboard`,
      },
    })
    if (error) {
      console.error("Kakao sign-in failed", error)
      toast({
        title: "카카오 로그인에 실패했습니다.",
        description: error.message,
        variant: "destructive",
      })
    }
  }

  const signOut = async () => {
    const { error } = await supabase.auth.signOut()
    if (error) {
      console.error("Sign-out failed", error)
      toast({
        title: "로그아웃에 실패했습니다.",
        description: error.message,
        variant: "destructive",
      })
    }
  }

  return (
    <AuthContext.Provider
      value={{
        session,
        user: session?.user ?? null,
        loading,
        signInWithGoogle,
        signInWithKakao,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) {
    throw new Error("useAuth must be used within an AuthProvider")
  }
  return ctx
}
