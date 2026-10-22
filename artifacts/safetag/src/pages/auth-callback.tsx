import { useEffect, useState } from "react"
import { useLocation } from "wouter"
import { Loader2 } from "lucide-react"
import { supabase } from "@/lib/supabase"

export default function AuthCallbackPage() {
  const [, navigate] = useLocation()
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  useEffect(() => {
    let mounted = true

    const handleCallback = async () => {
      const params = new URLSearchParams(window.location.search)
      const isSafeInternalPath = (value: string | null): value is string => {
        if (!value || !value.startsWith("/") || value.startsWith("//") || value.includes("\\")) return false
        try {
          const parsed = new URL(value, window.location.origin)
          return parsed.origin === window.location.origin
        } catch {
          return false
        }
      }
      const storedRedirect = (() => {
        try {
          const value = window.sessionStorage.getItem("safetag:post-login-redirect")
          if (value) window.sessionStorage.removeItem("safetag:post-login-redirect")
          return isSafeInternalPath(value) ? value : null
        } catch {
          return null
        }
      })()
      const queryRedirect = params.get("redirect")
      const redirectTarget = storedRedirect ?? (isSafeInternalPath(queryRedirect) ? queryRedirect : "/dashboard")
      const error = params.get("error")
      const code = params.get("code")

      if (error) {
        if (mounted) setErrorMessage("네이버 로그인 인증을 완료하지 못했습니다. 다시 시도해주세요.")
        return
      }

      const { data: existingSession } = await supabase.auth.getSession()
      if (existingSession.session) {
        if (mounted) navigate(redirectTarget, { replace: true })
        return
      }

      if (!code) {
        if (mounted) setErrorMessage("로그인 인증 정보를 확인할 수 없습니다.")
        return
      }

      const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code)
      if (exchangeError) {
        console.error("OAuth callback session exchange failed", exchangeError)
        if (mounted) setErrorMessage("로그인 인증을 완료하지 못했습니다. 다시 시도해주세요.")
        return
      }

      if (mounted) navigate(redirectTarget, { replace: true })
    }

    void handleCallback()

    return () => {
      mounted = false
    }
  }, [navigate])

  if (errorMessage) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background px-5">
        <div className="w-full max-w-sm rounded-2xl border bg-card p-6 text-center shadow-sm">
          <h1 className="text-lg font-semibold">네이버 로그인에 실패했습니다.</h1>
          <p className="mt-2 text-sm text-muted-foreground">{errorMessage}</p>
          <button
            type="button"
            className="mt-5 w-full rounded-xl bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground"
            onClick={() => navigate("/login", { replace: true })}
          >
            로그인 화면으로 돌아가기
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-background">
      <Loader2 className="h-7 w-7 animate-spin text-primary" aria-label="로그인 처리 중" />
    </div>
  )
}
