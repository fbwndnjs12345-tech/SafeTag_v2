import { useState } from "react"
import { Link } from "wouter"
import { ArrowLeft, CheckCircle2, Loader2, Mail } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { SafeTagLogo } from "@/components/ui/safetag-logo"
import { useAuth } from "@/hooks/use-auth"

export default function ForgotPasswordPage() {
  const { resetPasswordForEmail } = useAuth()
  const [email, setEmail] = useState("")
  const [submitting, setSubmitting] = useState(false)
  const [sentEmail, setSentEmail] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!email.trim() || submitting) return
    setSubmitting(true)
    setError(null)
    setSentEmail(null)
    try {
      const maskedEmail = await resetPasswordForEmail(email)
      setSentEmail(maskedEmail)
    } catch (err) {
      setError(err instanceof Error ? err.message : "재설정 메일을 보내지 못했습니다.")
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="min-h-screen bg-background flex items-center justify-center px-5 py-8">
      <div className="w-full max-w-md space-y-6">
        <Link href="/login" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors"><ArrowLeft className="h-4 w-4" />로그인으로</Link>
        <div className="flex flex-col items-center gap-3"><SafeTagLogo className="h-14 w-14 rounded-3xl bg-background p-1 shadow-soft-lg" /><span className="text-2xl font-bold">SafeTag</span></div>
        <div className="space-y-2 text-center"><div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary"><Mail className="h-7 w-7" /></div><h1 className="text-2xl font-bold">비밀번호를 잊으셨나요?</h1><p className="text-sm text-muted-foreground">가입한 이메일로 비밀번호 재설정 링크를 보내드립니다.</p></div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2"><Label htmlFor="reset-email">이메일</Label><Input id="reset-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" autoComplete="email" inputMode="email" /></div>
          {sentEmail && <div className="flex gap-2 rounded-xl border border-success/20 bg-success/5 p-3.5 text-sm text-success"><CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" /><span><strong>{sentEmail}</strong>로 비밀번호 재설정 메일을 보냈습니다. 메일함을 확인해주세요.</span></div>}
          {error && <p className="rounded-xl border border-destructive/20 bg-destructive/5 px-3.5 py-3 text-sm text-destructive">{error}</p>}
          <Button type="submit" className="w-full h-11 rounded-xl" disabled={!email.trim() || submitting}>{submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : null}{submitting ? "전송 중..." : "재설정 메일 보내기"}</Button>
        </form>
      </div>
    </div>
  )
}
