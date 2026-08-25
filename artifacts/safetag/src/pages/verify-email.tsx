import { useEffect, useMemo, useState } from "react"
import { Link, useLocation } from "wouter"
import { CheckCircle2, Loader2, Mail, RefreshCw } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useAuth } from "@/hooks/use-auth"
import { SafeTagLogo } from "@/components/ui/safetag-logo"

const RESEND_COOLDOWN_SECONDS = 60

export default function VerifyEmailPage() {
  const { user, loading, onboardingCompleted, resendSignupEmail } = useAuth()
  const [, navigate] = useLocation()
  const [resending, setResending] = useState(false)
  const [resent, setResent] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [cooldown, setCooldown] = useState(0)

  const email = useMemo(() => {
    const queryEmail = new URLSearchParams(window.location.search).get("email")
    return user?.email ?? queryEmail ?? "입력하신 이메일"
  }, [user?.email])

  useEffect(() => {
    if (loading) return
    if (user && onboardingCompleted === true) navigate("/dashboard")
    else if (user && onboardingCompleted === false) navigate("/signup")
  }, [loading, user, onboardingCompleted, navigate])

  useEffect(() => {
    if (cooldown <= 0) return
    const timer = window.setInterval(() => setCooldown((value) => Math.max(0, value - 1)), 1000)
    return () => window.clearInterval(timer)
  }, [cooldown])

  const handleResend = async () => {
    if (resending || cooldown > 0 || !email || email === "입력하신 이메일") return
    setResending(true)
    setError(null)
    setResent(false)
    try {
      await resendSignupEmail(email)
      setResent(true)
      setCooldown(RESEND_COOLDOWN_SECONDS)
    } catch (err) {
      setError(err instanceof Error ? err.message : "인증 메일을 다시 보내지 못했습니다.")
    } finally {
      setResending(false)
    }
  }

  return (
    <div className="min-h-screen bg-background flex items-center justify-center px-5 py-8">
      <div className="w-full max-w-md text-center space-y-7">
        <div className="flex flex-col items-center gap-3"><SafeTagLogo className="h-14 w-14 rounded-3xl bg-background p-1 shadow-soft-lg" /><span className="text-2xl font-bold">SafeTag</span></div>
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-primary/10 text-primary"><Mail className="h-8 w-8" /></div>
        <div className="space-y-2"><h1 className="text-2xl font-bold">이메일을 확인해주세요</h1><p className="text-sm leading-6 text-muted-foreground">{email}으로 인증 메일을 보냈습니다.<br />메일의 인증 버튼을 눌러 회원가입을 완료해주세요.</p></div>
        <div className="rounded-2xl border border-border bg-muted/30 p-4 text-left text-sm text-muted-foreground">인증 메일이 보이지 않으면 스팸함을 확인해주세요. 메일 발송에는 잠시 시간이 걸릴 수 있습니다.</div>
        {resent && <p className="flex items-center justify-center gap-2 text-sm text-success"><CheckCircle2 className="h-4 w-4" />인증 메일을 다시 보냈습니다.</p>}
        {error && <p className="rounded-xl border border-destructive/20 bg-destructive/5 px-3.5 py-3 text-sm text-destructive">{error}</p>}
        <div className="space-y-3"><Button type="button" variant="outline" className="w-full h-11 rounded-xl" onClick={handleResend} disabled={resending || cooldown > 0}>{resending ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}{resending ? "전송 중..." : cooldown > 0 ? `다시 보내기 (${cooldown}초)` : "인증 메일 다시 보내기"}</Button><Button asChild variant="ghost" className="w-full"><Link href="/login">로그인으로 돌아가기</Link></Button></div>
      </div>
    </div>
  )
}
