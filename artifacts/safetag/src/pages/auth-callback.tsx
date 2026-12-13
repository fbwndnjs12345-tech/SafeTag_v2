import { useEffect, useState } from "react"
import { useLocation } from "wouter"
import { Loader2 } from "lucide-react"
import { supabase } from "@/lib/supabase"
import { consumePendingAuthRedirect } from "@/lib/auth-redirect"

const CALLBACK_TIMEOUT_MS = 12000

function withCallbackTimeout<T>(request: PromiseLike<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = window.setTimeout(() => reject(new Error("로그인 인증 시간이 초과되었습니다.")), CALLBACK_TIMEOUT_MS)
    Promise.resolve(request).then(
      value => { window.clearTimeout(timer); resolve(value) },
      error => { window.clearTimeout(timer); reject(error) },
    )
  })
}

export default function AuthCallbackPage() {
  const [, navigate] = useLocation()
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  useEffect(() => {
    let mounted = true

    const handleCallback = async () => {
      const params = new URLSearchParams(window.location.search)
      const redirectTarget = consumePendingAuthRedirect()
      const providerError = params.get("error") || params.get("error_description")
      const code = params.get("code")

      try {
        if (providerError) throw new Error("로그인 제공자 인증이 거부되었거나 만료되었습니다.")

        const { data: existingSession, error: sessionError } = await withCallbackTimeout(supabase.auth.getSession())
        if (sessionError) throw sessionError
        if (existingSession.session) {
          if (mounted) navigate(redirectTarget, { replace: true })
          return
        }

        if (!code) throw new Error("로그인 인증 정보가 없거나 만료되었습니다.")

        const { error: exchangeError } = await withCallbackTimeout(supabase.auth.exchangeCodeForSession(code))
        if (exchangeError) throw exchangeError
        if (mounted) navigate(redirectTarget, { replace: true })
      } catch (cause) {
        console.error("OAuth callback session exchange failed", cause)
        if (mounted) {
          setErrorMessage(cause instanceof Error && cause.message.includes("시간이 초과")
            ? "인증 서버 응답이 지연되고 있습니다. 네트워크를 확인한 뒤 다시 로그인해주세요."
            : "로그인 인증 정보가 올바르지 않거나 만료되었습니다. 로그인 화면에서 다시 시도해주세요.")
        }
      }
    }

    void handleCallback()
    return () => { mounted = false }
  }, [navigate])

  if (errorMessage) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background px-5">
        <div className="w-full max-w-sm rounded-2xl border bg-card p-6 text-center shadow-sm">
          <h1 className="text-lg font-semibold">로그인 인증에 실패했습니다.</h1>
          <p className="mt-2 text-sm text-muted-foreground">{errorMessage}</p>
          <button
            type="button"
            className="mt-5 min-h-11 w-full rounded-xl bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground"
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
