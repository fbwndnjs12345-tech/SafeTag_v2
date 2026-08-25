import { useState } from "react"
import { Link, useLocation } from "wouter"
import { ArrowLeft, Check, Eye, EyeOff, Loader2, ShieldCheck } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { SafeTagLogo } from "@/components/ui/safetag-logo"
import { useAuth } from "@/hooks/use-auth"
import { isDisposableEmail, isValidEmail, normalizeEmail } from "@/lib/email-validation"

export default function EmailSignupPage() {
  const { signUpWithEmail } = useAuth()
  const [, navigate] = useLocation()
  const [name, setName] = useState("")
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [termsAgreed, setTermsAgreed] = useState(false)
  const [privacyAgreed, setPrivacyAgreed] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const normalizedEmail = normalizeEmail(email)
  const passwordMismatch = confirmPassword.length > 0 && password !== confirmPassword
  const emailValid = isValidEmail(normalizedEmail)
  const valid = name.trim().length >= 1 && emailValid && password.length >= 8 && password === confirmPassword && termsAgreed && privacyAgreed

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!valid || submitting) return
    setSubmitting(true)
    setError(null)
    try {
      if (await isDisposableEmail(normalizedEmail)) {
        throw new Error("일회용 또는 임시 이메일 주소는 사용할 수 없습니다. 일반 이메일 주소를 사용해주세요.")
      }

      const result = await signUpWithEmail(name, normalizedEmail, password)
      navigate(`/verify-email?email=${encodeURIComponent(result.email)}`)
    } catch (err) {
      const message = err instanceof Error ? err.message : "회원가입을 시작하지 못했습니다."
      setError(message.includes("disposable_email_not_allowed")
        ? "일회용 또는 임시 이메일 주소는 사용할 수 없습니다. 일반 이메일 주소를 사용해주세요."
        : message)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="min-h-screen bg-background flex items-center justify-center px-5 py-8">
      <div className="w-full max-w-md space-y-6">
        <div className="flex items-center justify-between">
          <Link href="/login" className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors"><ArrowLeft className="h-4 w-4" />로그인으로</Link>
        </div>
        <div className="flex flex-col items-center gap-3"><SafeTagLogo className="h-14 w-14 rounded-3xl bg-background p-1 shadow-soft-lg" /><span className="text-2xl font-bold">SafeTag</span></div>
        <div className="space-y-2 text-center"><h1 className="text-2xl font-bold">이메일로 회원가입</h1><p className="text-sm text-muted-foreground">이메일 인증 후 SafeTag 이용을 시작할 수 있습니다.</p></div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2"><Label htmlFor="signup-name">이름</Label><Input id="signup-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="이름을 입력하세요" autoComplete="name" /></div>
          <div className="space-y-2"><Label htmlFor="signup-email">이메일</Label><Input id="signup-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" autoComplete="email" inputMode="email" aria-invalid={email.length > 0 && !emailValid} />{email.length > 0 && !emailValid && <p className="text-xs text-destructive">올바른 이메일 주소를 입력해주세요.</p>}</div>
          <div className="space-y-2"><Label htmlFor="signup-password">비밀번호</Label><div className="relative"><Input id="signup-password" type={showPassword ? "text" : "password"} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="8자 이상" autoComplete="new-password" className="pr-11" /><button type="button" aria-label={showPassword ? "비밀번호 숨기기" : "비밀번호 보기"} className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-muted-foreground hover:text-foreground" onClick={() => setShowPassword((value) => !value)}>{showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button></div><p className="text-xs text-muted-foreground">비밀번호는 8자 이상으로 설정해주세요.</p></div>
          <div className="space-y-2"><Label htmlFor="signup-password-confirm">비밀번호 확인</Label><div className="relative"><Input id="signup-password-confirm" type={showConfirmPassword ? "text" : "password"} value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} placeholder="비밀번호를 다시 입력하세요" autoComplete="new-password" className="pr-11" aria-invalid={passwordMismatch} /><button type="button" aria-label={showConfirmPassword ? "비밀번호 확인 숨기기" : "비밀번호 확인 보기"} className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-muted-foreground hover:text-foreground" onClick={() => setShowConfirmPassword((value) => !value)}>{showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button></div>{passwordMismatch && <p className="text-xs text-destructive">비밀번호가 일치하지 않습니다.</p>}</div>

          <div className="space-y-2 pt-1">
            <label className="flex items-start gap-3 cursor-pointer rounded-xl border border-border p-3.5"><input type="checkbox" className="mt-0.5 h-4 w-4 accent-primary" checked={termsAgreed} onChange={(e) => setTermsAgreed(e.target.checked)} /><span className="text-sm leading-relaxed"><Link href="/terms" className="font-medium underline">이용약관</Link>에 동의합니다. <span className="text-muted-foreground">(필수)</span></span></label>
            <label className="flex items-start gap-3 cursor-pointer rounded-xl border border-border p-3.5"><input type="checkbox" className="mt-0.5 h-4 w-4 accent-primary" checked={privacyAgreed} onChange={(e) => setPrivacyAgreed(e.target.checked)} /><span className="text-sm leading-relaxed"><Link href="/privacy" className="font-medium underline">개인정보 처리방침</Link>에 동의합니다. <span className="text-muted-foreground">(필수)</span></span></label>
          </div>

          {error && <p className="rounded-xl border border-destructive/20 bg-destructive/5 px-3.5 py-3 text-sm text-destructive">{error}</p>}
          <Button type="submit" className="w-full h-11 rounded-xl" disabled={!valid || submitting}>{submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}{submitting ? "처리 중..." : "회원가입"}</Button>
        </form>

        <div className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground"><ShieldCheck className="h-3.5 w-3.5 text-success" />비밀번호는 Supabase Auth에서 안전하게 관리됩니다.</div>
      </div>
    </div>
  )
}
