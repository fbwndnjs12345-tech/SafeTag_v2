import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react"
import type { Session, User as SupabaseUser } from "@supabase/supabase-js"
import { supabase } from "@/lib/supabase"
import { useToast } from "@/hooks/use-toast"
import { assertServiceFeatureEnabled } from "@/lib/service-features"

interface AuthContextValue {
  session: Session | null
  user: SupabaseUser | null
  loading: boolean
  onboardingCompleted: boolean | null
  refreshSession: () => Promise<Session | null>
  signInWithGoogle: () => Promise<void>
  signInWithKakao: () => Promise<void>
  signInWithNaver: () => Promise<void>
  signInWithEmail: (email: string, password: string) => Promise<void>
  signUpWithEmail: (name: string, email: string, password: string) => Promise<{ email: string }>
  resendSignupEmail: (email: string) => Promise<void>
  resetPasswordForEmail: (email: string) => Promise<void>
  updatePassword: (password: string) => Promise<void>
  completeSignup: (termsVersion: string, privacyVersion: string) => Promise<void>
  signOut: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined)

const getBasePath = () => import.meta.env.BASE_URL.replace(/\/$/, "")
const getAuthRedirect = (path: string) => `${window.location.origin}${getBasePath()}${path}`

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [loading, setLoading] = useState(true)
  const [onboardingCompleted, setOnboardingCompleted] = useState<boolean | null>(null)
  const disabledRedirected = useRef(false)
  const { toast } = useToast()

  useEffect(() => {
    let mounted = true

    const loadOnboardingStatus = async (currentSession: Session | null) => {
      if (!currentSession) {
        if (mounted) {
          setOnboardingCompleted(null)
          setLoading(false)
        }
        return
      }

      const { error: ensureError } = await supabase.rpc("ensure_current_user_profile")
      if (ensureError) {
        console.error("Failed to ensure SafeTag profile", ensureError)
        if (mounted) setOnboardingCompleted(null)
        return
      }

      const { data, error } = await supabase
        .from("users")
        .select("onboarding_completed,is_active")
        .eq("id", currentSession.user.id)
        .maybeSingle()

      if (!mounted) return

      if (error) {
        console.error("Failed to load SafeTag signup status", error)
        setOnboardingCompleted(null)
        setLoading(false)
        return
      }

      if (data?.is_active === false) {
        if (!disabledRedirected.current) {
          disabledRedirected.current = true
          setSession(null)
          setOnboardingCompleted(null)
          setLoading(false)
          await supabase.auth.signOut()
          window.location.assign(`${getBasePath()}/login?error=account_disabled`)
        }
        return
      }

      disabledRedirected.current = false
      setOnboardingCompleted(data?.onboarding_completed ?? false)
      setLoading(false)
    }

    void supabase.auth.getSession().then(({ data, error }) => {
      if (!mounted) return
      if (error) {
        console.error("Failed to load Supabase session", error)
        setSession(null)
        setOnboardingCompleted(null)
        setLoading(false)
        return
      }
      setSession(data.session ?? null)
      void loadOnboardingStatus(data.session ?? null)
    })

    const { data: listener } = supabase.auth.onAuthStateChange((_, newSession) => {
      if (!mounted) return
      setSession(newSession)
      void loadOnboardingStatus(newSession)
    })

    return () => {
      mounted = false
      listener.subscription.unsubscribe()
    }
  }, [])

  const refreshSession = async () => {
    const { data, error } = await supabase.auth.getSession()
    if (error) {
      console.error("Failed to refresh Supabase session", error)
      return null
    }
    setSession(data.session ?? null)
    if (data.session) {
      const { data: profile, error: profileError } = await supabase
        .from("users")
        .select("onboarding_completed,is_active")
        .eq("id", data.session.user.id)
        .maybeSingle()
      if (!profileError) {
        if (profile?.is_active === false) {
          await supabase.auth.signOut()
          window.location.assign(`${getBasePath()}/login?error=account_disabled`)
          setSession(null)
          setOnboardingCompleted(null)
          return null
        }
        setOnboardingCompleted(profile?.onboarding_completed ?? false)
      }
    } else {
      setOnboardingCompleted(null)
    }
    return data.session ?? null
  }

  const signInWithGoogle = async () => {
    try {
      await assertServiceFeatureEnabled("login_google")
    } catch (error) {
      toast({ title: "Google 로그인 점검 중", description: error instanceof Error ? error.message : "잠시 후 다시 이용해주세요.", variant: "destructive" })
      return
    }
    const redirectTo = getAuthRedirect("/dashboard")
    const result = await supabase.auth.signInWithOAuth({ provider: "google", options: { redirectTo } })
    if (result.error) {
      console.error("Google sign-in failed", result.error)
      toast({ title: "로그인에 실패했습니다.", description: "Google 로그인을 시작하지 못했습니다.", variant: "destructive" })
    }
  }

  const signInWithKakao = async () => {
    try {
      await assertServiceFeatureEnabled("login_kakao")
    } catch (error) {
      toast({ title: "Kakao 로그인 점검 중", description: error instanceof Error ? error.message : "잠시 후 다시 이용해주세요.", variant: "destructive" })
      return
    }
    const redirectTo = getAuthRedirect("/dashboard")
    const result = await supabase.auth.signInWithOAuth({ provider: "kakao", options: { redirectTo } })
    if (result.error) {
      console.error("Kakao sign-in failed", result.error)
      toast({ title: "로그인에 실패했습니다.", description: "카카오 로그인을 시작하지 못했습니다.", variant: "destructive" })
    }
  }

  const signInWithNaver = async () => {
    try {
      await assertServiceFeatureEnabled("login_naver")
    } catch (error) {
      toast({ title: "Naver 로그인 점검 중", description: error instanceof Error ? error.message : "잠시 후 다시 이용해주세요.", variant: "destructive" })
      return
    }
    const redirectTo = getAuthRedirect("/auth/callback")
    const result = await supabase.auth.signInWithOAuth({
      provider: "custom:naver",
      options: { redirectTo, skipBrowserRedirect: true },
    })

    if (result.error) {
      console.error("Naver sign-in failed", result.error)
      toast({ title: "로그인에 실패했습니다.", description: "로그인을 시작하지 못했습니다.", variant: "destructive" })
      return
    }

    if (result.data?.url) {
      window.location.assign(result.data.url)
      return
    }

    console.error("Naver sign-in did not return an authorization URL")
    toast({ title: "로그인에 실패했습니다.", description: "네이버 로그인 인증창을 시작하지 못했습니다.", variant: "destructive" })
  }

  const signInWithEmail = async (email: string, password: string) => {
    await assertServiceFeatureEnabled("login_email")
    const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
    if (error) throw new Error(error.message)

    if (!data.user) throw new Error("로그인에 실패했습니다.")
    if (!data.user.email_confirmed_at) {
      await supabase.auth.signOut()
      throw new Error("이메일 인증을 완료한 후 로그인해주세요.")
    }
  }

  const signUpWithEmail = async (name: string, email: string, password: string) => {
    await assertServiceFeatureEnabled("signup")
    const normalizedEmail = email.trim().toLowerCase()
    const { data, error } = await supabase.auth.signUp({
      email: normalizedEmail,
      password,
      options: {
        data: { full_name: name.trim() },
        emailRedirectTo: getAuthRedirect("/verify-email"),
      },
    })

    if (error) throw new Error(error.message)
    if (!data.user) throw new Error("회원가입을 시작하지 못했습니다.")

    if (data.session) {
      await supabase.auth.signOut()
      throw new Error("이메일 인증이 활성화되지 않은 상태입니다. Supabase Auth의 이메일 확인 설정을 확인해주세요.")
    }

    return { email: normalizedEmail }
  }

  const resendSignupEmail = async (email: string) => {
    await assertServiceFeatureEnabled("signup")
    const { error } = await supabase.auth.resend({
      type: "signup",
      email: email.trim().toLowerCase(),
      options: { emailRedirectTo: getAuthRedirect("/verify-email") },
    })
    if (error) throw new Error(error.message)
  }

  const resetPasswordForEmail = async (email: string) => {
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase(), {
      redirectTo: getAuthRedirect("/update-password"),
    })
    if (error) throw new Error(error.message)
  }

  const updatePassword = async (password: string) => {
    const { error } = await supabase.auth.updateUser({ password })
    if (error) throw new Error(error.message)
  }

  const completeSignup = async (termsVersion: string, privacyVersion: string) => {
    await assertServiceFeatureEnabled("signup")
    const { error } = await supabase.rpc("complete_signup", {
      p_terms_version: termsVersion,
      p_privacy_version: privacyVersion,
    })
    if (error) throw new Error(error.message)
    setOnboardingCompleted(true)
  }

  const signOut = async () => {
    const { error } = await supabase.auth.signOut()
    if (error) {
      console.error("Sign-out failed", error)
      toast({ title: "로그아웃에 실패했습니다.", description: error.message, variant: "destructive" })
    }
  }

  return (
    <AuthContext.Provider value={{ session, user: session?.user ?? null, loading, onboardingCompleted, refreshSession, signInWithGoogle, signInWithKakao, signInWithNaver, signInWithEmail, signUpWithEmail, resendSignupEmail, resetPasswordForEmail, updatePassword, completeSignup, signOut }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error("useAuth must be used within AuthProvider")
  return ctx
}
