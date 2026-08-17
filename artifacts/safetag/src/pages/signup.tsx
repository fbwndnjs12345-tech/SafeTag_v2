import { useState } from "react"
import { Check, Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useAuth } from "@/hooks/use-auth"
import { SafeTagLogo } from "@/components/ui/safetag-logo"
import { getUserDisplayName } from "@/lib/user-display"

const TERMS_VERSION = "v1.0"
const PRIVACY_VERSION = "v1.0"

export default function SignupPage() {
  const { user, loading, onboardingCompleted, completeSignup } = useAuth()
  const [termsAgreed, setTermsAgreed] = useState(false)
  const [privacyAgreed, setPrivacyAgreed] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (loading) return <div className="min-h-screen flex items-center justify-center"><Loader2 className="h-7 w-7 animate-spin text-primary" /></div>
  if (!user) return <div className="min-h-screen flex items-center justify-center text-sm text-muted-foreground">로그인이 필요합니다.</div>
  if (onboardingCompleted) return <div className="min-h-screen flex items-center justify-center text-sm text-muted-foreground">이미 회원가입이 완료되었습니다.</div>

  const name = getUserDisplayName(user)
  const email = user.email ?? "이메일 정보 없음"
  const avatarUrl = typeof user.user_metadata?.avatar_url === "string" ? user.user_metadata.avatar_url : null

  const handleComplete = async () => {
    if (!termsAgreed || !privacyAgreed || submitting) return
    setSubmitting(true)
    setError(null)
    try {
      await completeSignup(TERMS_VERSION, PRIVACY_VERSION)
      window.location.assign(`${import.meta.env.BASE_URL}dashboard`)
    } catch (err) {
      setError(err instanceof Error ? err.message : "회원가입을 완료하지 못했습니다.")
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-5">
      <div className="w-full max-w-md space-y-7">
        <div className="flex flex-col items-center gap-3">
          <SafeTagLogo className="h-14 w-14 rounded-3xl bg-background p-1 shadow-soft-lg" />
          <span className="text-2xl font-bold">SafeTag</span>
        </div>

        <div className="space-y-2 text-center">
          <h1 className="text-2xl font-bold">회원가입을 완료해주세요</h1>
          <p className="text-sm text-muted-foreground">소셜 계정 인증이 완료되었습니다. 아래 정보를 확인하고 약관에 동의해주세요.</p>
        </div>

        <div className="rounded-2xl border border-border p-5 space-y-4">
          <div className="flex items-center gap-4">
            {avatarUrl ? <img src={avatarUrl} alt="프로필" className="h-14 w-14 rounded-full object-cover" /> : <div className="h-14 w-14 rounded-full bg-muted flex items-center justify-center text-lg font-semibold">{name.slice(0, 1)}</div>}
            <div className="min-w-0">
              <p className="font-semibold truncate">{name}</p>
              <p className="text-sm text-muted-foreground truncate">{email}</p>
            </div>
          </div>
        </div>

        <div className="space-y-3">
          <label className="flex items-start gap-3 cursor-pointer rounded-xl border border-border p-4">
            <input type="checkbox" className="mt-0.5 h-4 w-4 accent-primary" checked={termsAgreed} onChange={(e) => setTermsAgreed(e.target.checked)} />
            <span className="text-sm leading-relaxed"><a href="/terms" target="_blank" rel="noopener noreferrer" className="font-medium underline">이용약관</a>에 동의합니다. <span className="text-muted-foreground">(필수)</span></span>
          </label>
          <label className="flex items-start gap-3 cursor-pointer rounded-xl border border-border p-4">
            <input type="checkbox" className="mt-0.5 h-4 w-4 accent-primary" checked={privacyAgreed} onChange={(e) => setPrivacyAgreed(e.target.checked)} />
            <span className="text-sm leading-relaxed"><a href="/privacy" target="_blank" rel="noopener noreferrer" className="font-medium underline">개인정보 처리방침</a>에 동의합니다. <span className="text-muted-foreground">(필수)</span></span>
          </label>
        </div>

        {error && <p className="text-sm text-destructive text-center">회원가입을 완료하지 못했습니다. 잠시 후 다시 시도해주세요.</p>}

        <Button className="w-full h-12 rounded-2xl" disabled={!termsAgreed || !privacyAgreed || submitting} onClick={handleComplete}>
          {submitting ? <Loader2 className="h-5 w-5 animate-spin" /> : <Check className="h-5 w-5" />}
          {submitting ? "처리 중..." : "회원가입 완료"}
        </Button>

        <p className="text-xs text-muted-foreground text-center leading-relaxed">두 필수 약관에 모두 동의해야 회원가입을 완료할 수 있습니다.</p>
      </div>
    </div>
  )
}
