import { useEffect, useState } from "react"
import { Link, Redirect, useLocation } from "wouter"
import { ArrowLeft, Eye, EyeOff, ShieldCheck, Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Separator } from "@/components/ui/separator"
import { ThemeToggle } from "@/components/layout/theme-toggle"
import { useAuth } from "@/hooks/use-auth"
import { SafeTagLogo } from "@/components/ui/safetag-logo"

export default function LoginPage() {
  const { user, loading, onboardingCompleted, signInWithGoogle, signInWithKakao, signInWithNaver, signInWithEmail } = useAuth()
  const [, navigate] = useLocation()
  const redirectTarget = (() => { const value = new URLSearchParams(window.location.search).get("redirect"); return value && value.startsWith("/") && !value.startsWith("//") ? value : null })()
  const finishLogin = () => navigate(redirectTarget ?? "/dashboard")
  const saveOAuthRedirect = () => {
    if (!redirectTarget) return
    try { window.sessionStorage.setItem("safetag:post-login-redirect", redirectTarget) } catch { /* Optional browser storage. */ }
  }

  // Keep deep links (especially QR registration URLs) across authentication and
  // the required first-login onboarding flow, including email/password login.
  useEffect(() => {
    saveOAuthRedirect()
  }, [redirectTarget])
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [isSigningIn, setIsSigningIn] = useState<"google" | "kakao" | "naver" | "email" | null>(null)
  const [emailError, setEmailError] = useState<string | null>(null)

  if (!loading && user && onboardingCompleted === false) return <Redirect to="/signup" />
  if (!loading && user && onboardingCompleted === true) return <Redirect to={redirectTarget ?? "/dashboard"} />

  const handleGoogleSignIn = async () => { saveOAuthRedirect(); setIsSigningIn("google"); try { await signInWithGoogle(redirectTarget ?? undefined) } finally { setIsSigningIn(null) } }
  const handleKakaoSignIn = async () => { saveOAuthRedirect(); setIsSigningIn("kakao"); try { await signInWithKakao(redirectTarget ?? undefined) } finally { setIsSigningIn(null) } }
  const handleNaverSignIn = async () => { saveOAuthRedirect(); setIsSigningIn("naver"); try { await signInWithNaver(redirectTarget ?? undefined) } finally { setIsSigningIn(null) } }

  const handleEmailSignIn = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!email.trim() || !password || isSigningIn) return
    setIsSigningIn("email")
    setEmailError(null)
    try {
      await signInWithEmail(email, password)
      finishLogin()
    } catch (error) {
      setEmailError(error instanceof Error ? error.message : "이메일 로그인에 실패했습니다.")
    } finally {
      setIsSigningIn(null)
    }
  }

  return (
    <div className="public-shell min-h-screen bg-background flex">
      <div className="hidden lg:flex flex-col w-[480px] bg-primary p-10 relative overflow-hidden">
        <div className="flex items-center gap-3 relative z-10">
          <SafeTagLogo className="h-9 w-9 rounded-2xl bg-background p-1 shadow-sm" />
          <span className="text-xl font-bold text-white">SafeTag</span>
        </div>
        <div className="flex-1 flex flex-col justify-center relative z-10 space-y-8">
          <div className="space-y-4">
            <h1 className="text-4xl font-extrabold text-white leading-tight">소중한 물건을<br />안전하게 지키세요.</h1>
            <p className="text-primary-foreground/80 text-lg leading-relaxed">SafeTag의 QR 태그 하나로<br />분실물을 빠르게 찾아올 수 있습니다.</p>
          </div>
          <div className="space-y-3">
            {["개인정보 노출 없이 연락 가능", "QR 스캔 즉시 주인에게 알림", "안전한 물품 관리"].map((item) => (
              <div key={item} className="flex items-center gap-3"><div className="h-5 w-5 rounded-full bg-white/20 flex items-center justify-center shrink-0"><ShieldCheck className="h-3 w-3 text-white" /></div><span className="text-white/90 text-sm">{item}</span></div>
            ))}
          </div>
        </div>
        <div className="absolute -bottom-20 -right-20 h-72 w-72 rounded-full bg-white/5" />
        <div className="absolute -top-10 -right-10 h-48 w-48 rounded-full bg-white/5" />
        <div className="absolute bottom-40 -left-12 h-32 w-32 rounded-full bg-white/5" />
      </div>

      <div className="flex-1 flex min-w-0 flex-col">
        <div className="flex items-center justify-between p-4 md:p-6">
          <Link href="/landing" className="flex items-center gap-2 text-muted-foreground hover:text-foreground transition-colors text-sm"><ArrowLeft className="h-4 w-4" />홈으로</Link>
          <ThemeToggle />
        </div>
        <div className="flex-1 flex items-center justify-center p-4 sm:p-6 lg:p-10">
          <div className="w-full max-w-md space-y-7">
            <div className="lg:hidden flex flex-col items-center gap-3"><SafeTagLogo className="h-14 w-14 rounded-3xl bg-background p-1 shadow-soft-lg" /><span className="text-2xl font-bold">SafeTag</span></div>
            <div className="ui-readable space-y-2"><h2 className="text-2xl font-bold tracking-tight">환영합니다!</h2><p className="text-muted-foreground text-sm">계속하려면 로그인하거나 새 계정을 만드세요.</p></div>

            <div className="space-y-3">
              <Button variant="outline" className="w-full h-12 gap-3 rounded-xl text-sm font-semibold border-2 hover:border-primary/30 hover:bg-primary/5 transition-all" onClick={handleGoogleSignIn} disabled={isSigningIn !== null}>
                {isSigningIn === "google" ? <Loader2 className="h-5 w-5 animate-spin" /> : <svg viewBox="0 0 24 24" className="h-5 w-5" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92-3.28-4.74-3.28-8.09z" fill="#4285F4"/><path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/><path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/><path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/></svg>}
                {isSigningIn === "google" ? "로그인 중..." : "Google로 계속하기"}
              </Button>
              <Button type="button" className="w-full h-12 gap-3 rounded-xl text-sm font-semibold border-2 border-[#FEE500] bg-[#FEE500] text-[#191919] hover:bg-[#FEE500]/90 hover:border-[#FEE500]/90 transition-all" onClick={handleKakaoSignIn} disabled={isSigningIn !== null}>
                {isSigningIn === "kakao" ? <Loader2 className="h-5 w-5 animate-spin" /> : <svg viewBox="0 0 24 24" className="h-5 w-5" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><path d="M12 2.5c-5.523 0-10 3.478-10 7.77 0 2.758 1.837 5.183 4.61 6.566-.201.77-.728 2.792-.834 3.225-.13.536.196.529.411.384.168-.113 2.675-1.807 3.757-2.54.664.096 1.35.145 2.056.145 5.523 0 10-3.478 10-7.78S17.523 2.5 12 2.5z" fill="#191919"/></svg>}
                {isSigningIn === "kakao" ? "로그인 중..." : "카카오로 계속하기"}
              </Button>
              <Button type="button" className="w-full h-12 gap-3 rounded-xl text-sm font-semibold border-2 border-[#03C75A] bg-[#03C75A] text-white hover:bg-[#03C75A]/90 hover:border-[#03C75A]/90 transition-all" onClick={handleNaverSignIn} disabled={isSigningIn !== null}>
                {isSigningIn === "naver" ? <Loader2 className="h-5 w-5 animate-spin" /> : <svg viewBox="0 0 24 24" className="h-5 w-5" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><rect x="1" y="1" width="22" height="22" rx="3" fill="#fff"/><path d="M5.015 5.6h4.78l4.425 6.458V5.6h4.765v12.8h-4.78L9.78 11.943V18.4H5.015V5.6z" fill="#03C75A"/></svg>}
                {isSigningIn === "naver" ? "로그인 중..." : "네이버로 계속하기"}
              </Button>
            </div>

            <div className="relative"><div className="absolute inset-0 flex items-center"><Separator /></div><div className="relative flex justify-center text-xs uppercase"><span className="bg-background px-3 text-muted-foreground">또는</span></div></div>

            <form onSubmit={handleEmailSignIn} className="space-y-3">
              <div className="space-y-2"><Label htmlFor="login-email">이메일</Label><Input id="login-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" autoComplete="email" inputMode="email" /></div>
              <div className="space-y-2"><div className="flex items-center justify-between"><Label htmlFor="login-password">비밀번호</Label><Link href="/forgot-password" className="text-xs text-muted-foreground hover:text-foreground underline underline-offset-2">비밀번호를 잊으셨나요?</Link></div><div className="relative"><Input id="login-password" type={showPassword ? "text" : "password"} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="비밀번호를 입력하세요" autoComplete="current-password" className="pr-11" /><button type="button" className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-muted-foreground hover:text-foreground" aria-label={showPassword ? "비밀번호 숨기기" : "비밀번호 보기"} onClick={() => setShowPassword((value) => !value)}>{showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button></div></div>
              {emailError && <p className="rounded-xl border border-destructive/20 bg-destructive/5 px-3.5 py-3 text-sm text-destructive">{emailError}</p>}
              <Button type="submit" className="w-full h-11 rounded-xl" disabled={!email.trim() || !password || isSigningIn !== null}>{isSigningIn === "email" ? <Loader2 className="h-4 w-4 animate-spin" /> : null}{isSigningIn === "email" ? "로그인 중..." : "이메일로 로그인"}</Button>
            </form>

            <div className="flex items-center justify-center gap-2 text-sm"><span className="text-muted-foreground">아직 계정이 없나요?</span><Link href="/email-signup" className="font-semibold text-primary hover:underline">이메일로 회원가입</Link></div>
            <p className="text-xs text-muted-foreground text-center leading-relaxed">로그인 후 최초 이용 시 회원가입 완료 과정에서 SafeTag의{" "}<Link href="/terms" className="underline hover:text-foreground transition-colors">이용약관</Link>{" "}및{" "}<Link href="/privacy" className="underline hover:text-foreground transition-colors">개인정보처리방침</Link>에 별도로 동의해야 합니다.</p>
            <div className="flex items-center justify-center gap-4 pt-1"><div className="flex items-center gap-1.5 text-xs text-muted-foreground"><ShieldCheck className="h-3.5 w-3.5 text-success" /><span>보안 연결</span></div><div className="h-3 w-px bg-border" /><div className="flex items-center gap-1.5 text-xs text-muted-foreground"><ShieldCheck className="h-3.5 w-3.5 text-success" /><span>개인정보 보호</span></div></div>
          </div>
        </div>
      </div>
    </div>
  )
}
