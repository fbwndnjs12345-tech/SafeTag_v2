import { useEffect, useMemo, useState } from "react"
import { Link, useLocation } from "wouter"
import { ArrowLeft, CheckCircle2, Loader2, RefreshCw } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { useAuth } from "@/hooks/use-auth"
import { SafeTagLogo } from "@/components/ui/safetag-logo"

const RESEND_COOLDOWN_SECONDS = 60

export default function VerifyEmailPage() {
  const { user, loading, onboardingCompleted, verifySignupCode, resendSignupEmail } = useAuth()
  const [, navigate] = useLocation()
  const [code, setCode] = useState("")
  const [verifying, setVerifying] = useState(false)
  const [resending, setResending] = useState(false)
  const [resent, setResent] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [cooldown, setCooldown] = useState(0)

  const redirectTarget = useMemo(() => { const value = new URLSearchParams(window.location.search).get("redirect"); if (!value || !value.startsWith("/") || value.startsWith("//") || value.includes("\\")) return null; try { const url = new URL(value, window.location.origin); return url.origin === window.location.origin ? url.pathname + url.search + url.hash : null; } catch { return null; } }, [])

  const email = useMemo(() => {
    const queryEmail = new URLSearchParams(window.location.search).get("email")
    return user?.email ?? queryEmail ?? ""
  }, [user?.email])

  useEffect(() => {
    if (loading) return
    if (user && onboardingCompleted === true) navigate(redirectTarget ?? "/dashboard")
  }, [loading, user, onboardingCompleted, navigate])

  useEffect(() => {
    if (cooldown <= 0) return
    const timer = window.setInterval(() => setCooldown((value) => Math.max(0, value - 1)), 1000)
    return () => window.clearInterval(timer)
  }, [cooldown])

  const handleVerify = async (event: React.FormEvent) => {
    event.preventDefault()
    if (verifying || !/^\d{8}$/.test(code) || !email) return
    setVerifying(true)
    setError(null)
    try {
      await verifySignupCode(email, code)
      navigate(redirectTarget ? "/signup?redirect=" + encodeURIComponent(redirectTarget) : "/signup")
    } catch (err) {
      setError(err instanceof Error ? err.message : "이메일 인증을 완료하지 못했습니다.")
    } finally {
      setVerifying(false)
    }
  }

  const handleCodeChange = (value: string) => {
    const digits = value.replace(/\D/g, "").slice(0, 8)
    setCode(digits)
    setError(null)
  }

  const handleResend = async () => {
    if (resending || cooldown > 0 || !email) return
    setResending(true)
    setError(null)
    setResent(false)
    try {
      await resendSignupEmail(email)
      setResent(true)
      setCode("")
      setCooldown(RESEND_COOLDOWN_SECONDS)
    } catch (err) {
      setError(err instanceof Error ? err.message : "인증번호를 다시 보내지 못했습니다.")
    } finally {
      setResending(false)
    }
  }

  return (
    <div className="min-h-screen bg-background flex items-center justify-center px-5 py-8">
      <div className="w-full max-w-md space-y-7">
        <div className="flex items-center justify-between">
          <Link href="/login" className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors"><ArrowLeft className="h-4 w-4" />로그인으로</Link>
        </div>
        <div className="flex flex-col items-center gap-3"><SafeTagLogo className="h-14 w-14 rounded-3xl bg-background p-1 shadow-soft-lg" /><span className="text-2xl font-bold">SafeTag</span></div>
        <div className="space-y-2 text-center"><h1 className="text-2xl font-bold">이메일을 확인해주세요</h1><p className="text-sm leading-6 text-muted-foreground">{email || "입력하신 이메일"}으로 8자리 인증번호를 보냈습니다.<br />메일에 표시된 인증번호를 입력해주세요.</p></div>

        <form onSubmit={handleVerify} className="space-y-4">
          <div className="space-y-2"><label htmlFor="email-verification-code" className="text-sm font-medium">인증번호</label><Input id="email-verification-code" value={code} onChange={(event) => handleCodeChange(event.target.value)} inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{8}" maxLength={8} placeholder="8자리 숫자" className="h-12 text-center text-xl font-semibold tracking-[0.35em]" aria-label="8자리 이메일 인증번호" /></div>
          {error && <p className="rounded-xl border border-destructive/20 bg-destructive/5 px-3.5 py-3 text-sm text-destructive">{error}</p>}
          {resent && <p className="flex items-center justify-center gap-2 text-sm text-success"><CheckCircle2 className="h-4 w-4" />새 인증번호를 보냈습니다.</p>}
          <Button type="submit" className="w-full h-11 rounded-xl" disabled={code.length !== 8 || verifying}>{verifying ? <Loader2 className="h-4 w-4 animate-spin" /> : null}{verifying ? "인증 중..." : "이메일 인증"}</Button>
        </form>

        <div className="rounded-2xl border border-border bg-muted/30 p-4 text-center text-sm text-muted-foreground">인증번호는 일정 시간이 지나면 만료됩니다. 메일이 보이지 않으면 스팸함도 확인해주세요.</div>
        <div className="space-y-3"><Button type="button" variant="outline" className="w-full h-11 rounded-xl" onClick={handleResend} disabled={resending || cooldown > 0 || !email}>{resending ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}{resending ? "전송 중..." : cooldown > 0 ? `인증번호 다시 보내기 (${cooldown}초)` : "인증번호 다시 보내기"}</Button></div>
      </div>
    </div>
  )
}
