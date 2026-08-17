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
  signInWithNaver: () => Promise<void>
  signOut: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [loading, setLoading] = useState(true)
  const { toast } = useToast()

  useEffect(() => {
    let mounted = true

    const loadSession = async () => {
      try {
        const { data, error } = await supabase.auth.getSession()
        if (!mounted) return

        if (error) {
          console.error("Failed to load Supabase session", error)
        }

        setSession(data.session ?? null)
        setLoading(false)
      } catch (error) {
        if (!mounted) return
        console.error("Unexpected error loading Supabase session", error)
        setSession(null)
        setLoading(false)
      }
    }

    const { data: listener } = supabase.auth.onAuthStateChange((_event, newSession) => {
      if (!mounted) return
      setSession(newSession)
      // The initial loading state is controlled by getSession() above.
      // Do not clear it from an early INITIAL_SESSION event, otherwise the
      // protected dashboard route can redirect to /login before getSession()
      // has finished restoring the persisted OAuth session.
    })

    void loadSession()

    return () => {
      mounted = false
      listener.subscription.unsubscribe()
    }
  }, [])

  const signInWithGoogle = async () => {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: `${window.location.origin}${import.meta.env.BASE_URL}dashboard`,
      },
    })
    if (error) {
      console.error("Google sign-in failed", error)
      toast({ title: "로그인에 실패했습니다.", description: "Google 로그인을 시작하지 못했습니다.", variant: "destructive" })
    }
  }

  const signInWithKakao = async () => {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "kakao",
      options: {
        redirectTo: `${window.location.origin}${import.meta.env.BASE_URL}dashboard`,
      },
    })
    if (error) {
      console.error("Kakao sign-in failed", error)
      toast({ title: "카카오 로그인에 실패했습니다.", description: "카카오 로그인을 시작하지 못했습니다.", variant: "destructive" })
    }
  }

  const signInWithNaver = async () => {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "custom:naver",
      options: {
        redirectTo: `${window.location.origin}${import.meta.env.BASE_URL}dashboard`,
      },
    })
    if (error) {
      console.error("Naver sign-in failed", error)
      toast({ title: "네이버 로그인에 실패했습니다.", description: "네이버 로그인을 시작하지 못했습니다.", variant: "destructive" })
    }
  }

  const signOut = async () => {
    const { error } = await supabase.auth.signOut()
    if (error) {
      console.error("Sign-out failed", error)
      toast({ title: "로그아웃에 실패했습니다.", description: error.message, variant: "destructive" })
    }
  }

  return (
    <AuthContext.Provider value={{ session, user: session?.user ?? null, loading, signInWithGoogle, signInWithKakao, signInWithNaver, signOut }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error("useAuth must be used within an AuthProvider")
  return ctx
}
