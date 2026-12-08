import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react"
import type { Session, User as SupabaseUser } from "@supabase/supabase-js"
import { supabase } from "@/lib/supabase"
import { useToast } from "@/hooks/use-toast"
import { assertServiceFeatureEnabled } from "@/lib/service-features"
import { CURRENT_TERMS_VERSION, CURRENT_PRIVACY_VERSION } from "@/lib/legal-versions"

interface SafeTagPasswordStatus {
  isSocialAccount: boolean
  configured: boolean
  verified: boolean
}

interface AuthContextValue {
  session: Session | null
  user: SupabaseUser | null
  loading: boolean
  onboardingCompleted: boolean | null
  passwordStatus: SafeTagPasswordStatus
  refreshSession: () => Promise<Session | null>
  refreshPasswordStatus: () => Promise<SafeTagPasswordStatus>
  setSafeTagPassword: (password: string) => Promise<void>
  verifySafeTagPassword: (password: string) => Promise<void>
  signInWithApple: (redirectPath?: string) => Promise<void>
  signInWithGoogle: (redirectPath?: string) => Promise<void>
  signInWithKakao: (redirectPath?: string) => Promise<void>
  signInWithNaver: (redirectPath?: string) => Promise<void>
  signInWithEmail: (email: string, password: string) => Promise<void>
  signUpWithEmail: (name: string, email: string, password: string) => Promise<{ email: string }>
  verifySignupCode: (email: string, code: string) => Promise<void>
  resendSignupEmail: (email: string) => Promise<void>
  resetPasswordForEmail: (email: string) => Promise<string>
  updatePassword: (password: string) => Promise<void>
  completeSignup: (termsVersion: string, privacyVersion: string) => Promise<void>
  signOut: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined)

const withTimeout = <T,>(request: PromiseLike<T>, label: string, timeoutMs = 10000): Promise<T> =>
  new Promise((resolve, reject) => {
    const timer = window.setTimeout(() => reject(new Error(`${label} 시간 초과`)), timeoutMs)
    Promise.resolve(request).then(
      (value) => { window.clearTimeout(timer); resolve(value) },
      (error) => { window.clearTimeout(timer); reject(error) }
    )
  })

const SOCIAL_PROVIDERS = new Set(["apple", "google", "kakao", "custom:naver", "naver"])
const getBasePath = () => import.meta.env.BASE_URL.replace(/\/$/, "")
const getAuthRedirect = (path: string) => `${window.location.origin}${getBasePath()}${path}`

function getVerifiedStatusFromSession(user: SupabaseUser | null, session: Session | null): SafeTagPasswordStatus {
  if (!user) return { isSocialAccount: false, configured: false, verified: false }
  const providers = new Set((user.identities ?? []).map((identity) => identity.provider))
  const isSocialAccount = [...providers].some((provider) => SOCIAL_PROVIDERS.has(provider))
  const hasEmailIdentity = providers.has("email")
  const configured = Boolean(user.app_metadata?.safetag_password_configured === true || (hasEmailIdentity && !isSocialAccount))
  const verifiedUntil = Number(user.app_metadata?.safetag_password_verified_until ?? 0)
  const verifiedSessionId = user.app_metadata?.safetag_password_verified_session_id
  const currentSessionId = session?.access_token ? session.user?.id && session.access_token.split(".")[1] : null
  let sessionId: string | null = null
  if (currentSessionId) {
    try {
      const base64 = currentSessionId.replace(/-/g, "+").replace(/_/g, "/")
      const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, "=")
      const payload = JSON.parse(atob(padded)) as { session_id?: string }
      sessionId = payload.session_id ?? null
    } catch {
      sessionId = null
    }
  }
  const verified = isSocialAccount && configured && verifiedSessionId === sessionId && verifiedUntil > Math.floor(Date.now() / 1000)
  return { isSocialAccount, configured, verified }
}

function mapEmailAuthError(error: { message?: string; status?: number } | null | undefined) {
  const message = error?.message?.toLowerCase() ?? ""
  if (message.includes("email not confirmed") || message.includes("email_not_confirmed")) return "이메일 인증을 완료한 후 로그인해주세요."
  if (message.includes("invalid login credentials") || message.includes("invalid_credentials") || error?.status === 400) return "이메일 또는 비밀번호가 올바르지 않습니다."
  if (message.includes("rate limit") || message.includes("too many requests") || error?.status === 429) return "요청이 너무 많습니다. 잠시 후 다시 시도해주세요."
  if (message.includes("already registered") || message.includes("already been registered") || message.includes("user already registered")) return "이미 가입된 이메일입니다. 로그인해주세요."
  if (message.includes("disposable_email_not_allowed")) return "일회용 또는 임시 이메일 주소는 사용할 수 없습니다. 일반 이메일 주소를 사용해주세요."
  return null
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [loading, setLoading] = useState(true)
  const [onboardingCompleted, setOnboardingCompleted] = useState<boolean | null>(null)
  const [passwordStatus, setPasswordStatus] = useState<SafeTagPasswordStatus>({ isSocialAccount: false, configured: false, verified: false })
  const disabledRedirected = useRef(false)
  const authLoadVersion = useRef(0)
  const currentSessionRef = useRef<Session | null>(null)
  const { toast } = useToast()

  const refreshPasswordStatus = async () => {
    const { data, error } = await supabase.auth.getUser()
    if (error || !data.user) {
      const empty = { isSocialAccount: false, configured: false, verified: false }
      setPasswordStatus(empty)
      return empty
    }
    const currentSession = session
    const next = getVerifiedStatusFromSession(data.user, currentSession)
    setPasswordStatus(next)
    return next
  }

  useEffect(() => {
    let mounted = true
    const loadOnboardingStatus = async (currentSession: Session | null, blockUI = true) => {
      const loadVersion = ++authLoadVersion.current
      if (!currentSession) {
        if (mounted) {
          setOnboardingCompleted(null)
          setPasswordStatus({ isSocialAccount: false, configured: false, verified: false })
          setLoading(false)
        }
        return
      }
      if (blockUI) setLoading(true)
      try {
      const { error: ensureError } = await withTimeout(supabase.rpc("ensure_current_user_profile"), "사용자 프로필 초기화")
      if (!mounted || loadVersion !== authLoadVersion.current) return
      if (ensureError) {
        console.error("Failed to ensure SafeTag profile", ensureError)
        if (mounted) {
          setOnboardingCompleted(null)
          setPasswordStatus({ isSocialAccount: false, configured: false, verified: false })
          setLoading(false)
        }
        return
      }
      // Profile and fresh auth metadata are independent after profile creation;
      // fetch them concurrently to remove one full network round-trip from startup.
      const [profileResult, userResult] = await Promise.all([
        withTimeout(supabase.from("users").select("onboarding_completed,is_active,terms_version,privacy_version").eq("id", currentSession.user.id).maybeSingle(), "회원 정보 조회"),
        withTimeout(supabase.auth.getUser(), "계정 정보 확인"),
      ])
      if (!mounted || loadVersion !== authLoadVersion.current) return
      const { data, error } = profileResult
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
          setPasswordStatus({ isSocialAccount: false, configured: false, verified: false })
          setLoading(false)
          await supabase.auth.signOut()
          window.location.assign(`${getBasePath()}/login?error=account_disabled`)
        }
        return
      }
      disabledRedirected.current = false
      setOnboardingCompleted(Boolean(data?.onboarding_completed && data.terms_version === CURRENT_TERMS_VERSION && data.privacy_version === CURRENT_PRIVACY_VERSION))
      // app_metadata is updated server-side when the SafeTag password is set.
      // Use the concurrently refreshed user record when available.
      setPasswordStatus(getVerifiedStatusFromSession(userResult.data.user ?? currentSession.user, currentSession))
      setLoading(false)
      } catch (error) {
        if (!mounted || loadVersion !== authLoadVersion.current) return
        console.error("Failed to initialize SafeTag account", error)
        setOnboardingCompleted(null)
        setPasswordStatus({ isSocialAccount: false, configured: false, verified: false })
        setLoading(false)
      }
    }
    void withTimeout(supabase.auth.getSession(), "로그인 정보 확인")
      .then(({ data, error }) => {
        if (!mounted) return
        if (error) {
          console.error("Failed to load Supabase session", error)
          setSession(null)
          setOnboardingCompleted(null)
          setPasswordStatus({ isSocialAccount: false, configured: false, verified: false })
          setLoading(false)
          return
        }
        currentSessionRef.current = data.session ?? null
        setSession(data.session ?? null)
        void loadOnboardingStatus(data.session ?? null)
      })
      .catch((error) => {
        if (!mounted) return
        console.error("Supabase session initialization failed", error)
        setSession(null)
        setOnboardingCompleted(null)
        setPasswordStatus({ isSocialAccount: false, configured: false, verified: false })
        setLoading(false)
      })
    const { data: listener } = supabase.auth.onAuthStateChange((event, newSession) => {
      if (!mounted) return
      const previousSession = currentSessionRef.current
      currentSessionRef.current = newSession
      setSession(newSession)

      // Initial session and token refresh events do not require a profile reload.
      // Re-fetching the profile for every token rotation used to block the whole
      // dashboard behind the global loader and issue several serial requests.
      if (event === "INITIAL_SESSION" || event === "TOKEN_REFRESHED") return

      const identityChanged = previousSession?.user.id !== newSession?.user.id
      const blockUI = !previousSession || !newSession || identityChanged
      window.setTimeout(() => {
        if (!mounted) return
        void loadOnboardingStatus(newSession, blockUI)
      }, 0)
    })
    return () => {
      mounted = false
      listener.subscription.unsubscribe()
    }
  }, [])

  const refreshSession = async () => {
    try {
      const { data, error } = await withTimeout(supabase.auth.refreshSession(), "로그인 세션 갱신")
      if (error) throw error
      const nextSession = data.session ?? null
      setSession(nextSession)
      if (!nextSession) {
        setOnboardingCompleted(null)
        setPasswordStatus({ isSocialAccount: false, configured: false, verified: false })
        return null
      }

      const { error: ensureError } = await withTimeout(
        supabase.rpc("ensure_current_user_profile"),
        "사용자 프로필 초기화"
      )
      if (ensureError) throw ensureError

      const { data: profile, error: profileError } = await withTimeout(
        supabase.from("users").select("onboarding_completed,is_active,terms_version,privacy_version").eq("id", nextSession.user.id).maybeSingle(),
        "회원 정보 조회"
      )
      if (profileError) throw profileError
      if (profile?.is_active === false) {
        await supabase.auth.signOut()
        window.location.assign(`${getBasePath()}/login?error=account_disabled`)
        setSession(null)
        setOnboardingCompleted(null)
        setPasswordStatus({ isSocialAccount: false, configured: false, verified: false })
        return null
      }
      setOnboardingCompleted(Boolean(profile?.onboarding_completed && profile.terms_version === CURRENT_TERMS_VERSION && profile.privacy_version === CURRENT_PRIVACY_VERSION))
      setPasswordStatus(getVerifiedStatusFromSession(nextSession.user, nextSession))
      return nextSession
    } catch (error) {
      console.error("Failed to recover SafeTag session/profile", error)
      throw error
    }
  }

  const invokePasswordFunction = async (action: "set" | "verify" | "status", password?: string) => {
    // Do not refresh during OAuth onboarding. The auth listener can refresh at
    // the same time, and concurrent refreshes can rotate the refresh token.
    let currentSession = session
    if (!currentSession) {
      const { data, error } = await supabase.auth.getSession()
      if (error || !data.session) throw new Error("비밀번호 인증 서버에 연결할 수 없습니다. 잠시 후 다시 시도해주세요.")
      currentSession = data.session
      setSession(currentSession)
    }
    const { data, error } = await supabase.functions.invoke("safetag-password", { body: password === undefined ? { action } : { action, password } })
    if (error) {
      const functionError = error as typeof error & { context?: Response }
      const response = functionError.context
      if (response) {
        let responseBody: { error?: string; message?: string } | null = null
        try { responseBody = await response.clone().json() } catch { responseBody = null }
        if (responseBody?.error === "invalid_password" && (response.status === 400 || response.status === 401)) throw new Error("비밀번호가 올바르지 않습니다.")
        if (responseBody?.error === "rate_limited" || response.status === 429) throw new Error(responseBody?.message || "잠시 후 다시 시도해주세요.")
        if (response.status >= 500) throw new Error("일시적인 오류가 발생했습니다. 잠시 후 다시 시도해주세요.")
      }
      throw new Error("비밀번호 인증 서버에 연결할 수 없습니다. 잠시 후 다시 시도해주세요.")
    }
    if (data?.error) {
      if (data.error === "invalid_password") throw new Error("비밀번호가 올바르지 않습니다.")
      if (data.error === "rate_limited") throw new Error(data.message || "잠시 후 다시 시도해주세요.")
      throw new Error(data.message || "비밀번호 인증을 처리하지 못했습니다.")
    }
    return data as { configured: boolean; verified: boolean }
  }

  const setSafeTagPassword = async (password: string) => {
    if (password.length < 8) throw new Error("비밀번호는 8자 이상으로 설정해주세요.")
    const result = await invokePasswordFunction("set", password)
    setPasswordStatus({ isSocialAccount: true, configured: result.configured === true, verified: result.verified === true })
  }

  const verifySafeTagPassword = async (password: string) => {
    const result = await invokePasswordFunction("verify", password)
    setPasswordStatus({ isSocialAccount: true, configured: result.configured === true, verified: result.verified === true })
  }

  const signInWithApple = async (redirectPath?: string) => {
    const result = await supabase.auth.signInWithOAuth({
      provider: "apple",
      options: { redirectTo: getAuthRedirect(redirectPath ?? "/dashboard") },
    })
    if (result.error) {
      console.error("Apple sign-in failed", result.error)
      throw new Error("Apple 로그인을 시작하지 못했습니다. 잠시 후 다시 시도해주세요.")
    }
  }

  const signInWithGoogle = async (redirectPath?: string) => {
    try {
      await assertServiceFeatureEnabled("login_google")
    } catch (error) {
      throw new Error(error instanceof Error ? error.message : "Google 로그인을 현재 사용할 수 없습니다.")
    }
    const result = await supabase.auth.signInWithOAuth({ provider: "google", options: { redirectTo: getAuthRedirect(redirectPath ?? "/dashboard") } })
    if (result.error) {
      console.error("Google sign-in failed", result.error)
      throw new Error("Google 로그인을 시작하지 못했습니다. 잠시 후 다시 시도해주세요.")
    }
  }

  const signInWithKakao = async (redirectPath?: string) => {
    try {
      await assertServiceFeatureEnabled("login_kakao")
    } catch (error) {
      throw new Error(error instanceof Error ? error.message : "카카오 로그인을 현재 사용할 수 없습니다.")
    }
    const result = await supabase.auth.signInWithOAuth({ provider: "kakao", options: { redirectTo: getAuthRedirect(redirectPath ?? "/dashboard") } })
    if (result.error) {
      console.error("Kakao sign-in failed", result.error)
      throw new Error("카카오 로그인을 시작하지 못했습니다. 잠시 후 다시 시도해주세요.")
    }
  }

  const signInWithNaver = async (redirectPath?: string) => {
    try { await assertServiceFeatureEnabled("login_naver") } catch (error) { toast({ title: "Naver 로그인 점검 중", description: error instanceof Error ? error.message : "잠시 후 다시 이용해주세요.", variant: "destructive" }); return }
    const result = await supabase.auth.signInWithOAuth({ provider: "custom:naver", options: { redirectTo: getAuthRedirect("/auth/callback"), skipBrowserRedirect: true } })
    if (result.error) { console.error("Naver sign-in failed", result.error); toast({ title: "로그인에 실패했습니다.", description: "로그인을 시작하지 못했습니다.", variant: "destructive" }); return }
    if (result.data?.url) { window.location.assign(result.data.url); return }
    console.error("Naver sign-in did not return an authorization URL")
    toast({ title: "로그인에 실패했습니다.", description: "네이버 로그인 인증창을 시작하지 못했습니다.", variant: "destructive" })
  }

  const signInWithEmail = async (email: string, password: string) => {
    await assertServiceFeatureEnabled("login_email")
    const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim().toLowerCase(), password })
    if (error) throw new Error(mapEmailAuthError(error) ?? "이메일 또는 비밀번호가 올바르지 않습니다.")
    if (!data.user) throw new Error("이메일 또는 비밀번호가 올바르지 않습니다.")
    if (!data.user.email_confirmed_at) {
      await supabase.auth.signOut()
      throw new Error("이메일 인증을 완료한 후 로그인해주세요.")
    }
  }

  const signUpWithEmail = async (name: string, email: string, password: string) => {
    await assertServiceFeatureEnabled("signup")
    const normalizedEmail = email.trim().toLowerCase()
    const { data, error } = await supabase.auth.signUp({ email: normalizedEmail, password, options: { data: { full_name: name.trim() } } })
    if (error) throw new Error(mapEmailAuthError(error) ?? "회원가입을 시작하지 못했습니다. 잠시 후 다시 시도해주세요.")
    if (!data.user) throw new Error("회원가입을 시작하지 못했습니다.")
    // With email confirmation enabled, Supabase intentionally returns an obfuscated
    // user for an already-confirmed account instead of exposing an existence error.
    // An empty identities array is the safe client-side signal that the response is
    // obfuscated; do not query auth.users from the browser to determine existence.
    if (Array.isArray(data.user.identities) && data.user.identities.length === 0) {
      throw new Error("이미 가입된 이메일입니다. 로그인해주세요.")
    }
    if (data.session) {
      await supabase.auth.signOut()
      throw new Error("이메일 인증이 활성화되지 않은 상태입니다. Supabase Auth의 이메일 확인 설정을 확인해주세요.")
    }
    return { email: normalizedEmail }
  }

  const verifySignupCode = async (email: string, code: string) => {
    const normalizedEmail = email.trim().toLowerCase()
    const normalizedCode = code.replace(/\D/g, "")
    if (!/^\d{8}$/.test(normalizedCode)) throw new Error("8자리 인증번호를 입력해주세요.")
    const { data, error } = await supabase.auth.verifyOtp({ email: normalizedEmail, token: normalizedCode, type: "email" })
    if (error) {
      const message = error.message.toLowerCase()
      if (error.status === 429 || message.includes("rate limit") || message.includes("too many requests")) throw new Error("인증 요청이 너무 많습니다. 잠시 후 다시 시도해주세요.")
      if (message.includes("expired") || message.includes("invalid") || message.includes("otp")) throw new Error("인증번호가 올바르지 않거나 만료되었습니다. 새 인증번호를 요청해주세요.")
      throw new Error("이메일 인증을 완료하지 못했습니다. 잠시 후 다시 시도해주세요.")
    }
    if (!data.session || !data.user) throw new Error("이메일 인증을 완료하지 못했습니다. 다시 시도해주세요.")
    await refreshSession()
  }

  const resendSignupEmail = async (email: string) => {
    await assertServiceFeatureEnabled("signup")
    const { error } = await supabase.auth.resend({ type: "signup", email: email.trim().toLowerCase() })
    if (error) {
      if (error.status === 429 || error.message.toLowerCase().includes("rate limit") || error.message.toLowerCase().includes("too many requests")) throw new Error("인증번호 요청이 너무 많습니다. 잠시 후 다시 시도해주세요.")
      throw new Error("인증번호를 다시 보내지 못했습니다. 잠시 후 다시 시도해주세요.")
    }
  }

  const resetPasswordForEmail = async (email: string) => {
    const { data, error } = await supabase.functions.invoke("password-reset-request", {
      body: { email: email.trim().toLowerCase() },
    })
    if (error) {
      const functionError = error as typeof error & { context?: Response }
      const response = functionError.context
      if (response) {
        let responseBody: { error?: string; message?: string } | null = null
        try { responseBody = await response.clone().json() } catch { responseBody = null }
        if (response.status === 429 || responseBody?.error === "rate_limited") {
          throw new Error("요청이 너무 많습니다. 잠시 후 다시 시도해주세요.")
        }
        if (responseBody?.message) throw new Error(responseBody.message)
      }
      throw new Error("비밀번호 재설정 메일을 보내지 못했습니다. 잠시 후 다시 시도해주세요.")
    }
    if (!data?.ok) {
      throw new Error("비밀번호 재설정 요청을 처리하지 못했습니다. 잠시 후 다시 시도해주세요.")
    }
    // Mask the address locally; the server deliberately does not disclose
    // whether the account exists.
    const normalizedEmail = email.trim().toLowerCase()
    const [localPart, domain] = normalizedEmail.split("@")
    if (!localPart || !domain) return "입력하신 이메일"
    const maskedLocal = localPart.length <= 2
      ? `${localPart[0] ?? ""}***`
      : `${localPart.slice(0, 2)}***${localPart.slice(-1)}`
    return `${maskedLocal}@${domain}`
  }

  const updatePassword = async (password: string) => {
    const { error } = await supabase.auth.updateUser({ password })
    if (error) throw new Error(error.message)
  }

  const completeSignup = async (termsVersion: string, privacyVersion: string) => {
    await assertServiceFeatureEnabled("signup")
    const { error } = await supabase.rpc("complete_signup", { p_terms_version: termsVersion, p_privacy_version: privacyVersion })
    if (error) throw new Error(error.message)
    setOnboardingCompleted(true)
  }

  const signOutLockRef = useRef(false)
  const signOut = async () => {
    if (signOutLockRef.current) return
    signOutLockRef.current = true
    try {
      const { error } = await supabase.auth.signOut()
      if (error) { console.error("Sign-out failed", error); toast({ title: "로그아웃에 실패했습니다.", description: error.message, variant: "destructive" }) }
    } finally {
      signOutLockRef.current = false
    }
  }

  return <AuthContext.Provider value={{ session, user: session?.user ?? null, loading, onboardingCompleted, passwordStatus, refreshSession, refreshPasswordStatus, setSafeTagPassword, verifySafeTagPassword, signInWithApple, signInWithGoogle, signInWithKakao, signInWithNaver, signInWithEmail, signUpWithEmail, verifySignupCode, resendSignupEmail, resetPasswordForEmail, updatePassword, completeSignup, signOut }}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error("useAuth must be used within AuthProvider")
  return ctx
}
