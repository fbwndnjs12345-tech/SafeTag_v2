import { useState } from "react"
import { Link, Redirect } from "wouter"
import { ArrowLeft, ShieldCheck, Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import { ThemeToggle } from "@/components/layout/theme-toggle"
import { useAuth } from "@/hooks/use-auth"
import { SafeTagLogo } from "@/components/ui/safetag-logo"

export default function LoginPage() {
  const { user, loading, signInWithGoogle, signInWithKakao } = useAuth()
  const [isSigningIn, setIsSigningIn] = useState<"google" | "kakao" | null>(null)

  // Already authenticated -- no reason to show the login screen.
  if (!loading && user) {
    return <Redirect to="/dashboard" />
  }

  const handleGoogleSignIn = async () => {
    setIsSigningIn("google")
    try {
      await signInWithGoogle()
    } finally {
      setIsSigningIn(null)
    }
  }

  const handleKakaoSignIn = async () => {
    setIsSigningIn("kakao")
    try {
      await signInWithKakao()
    } finally {
      setIsSigningIn(null)
    }
  }

  return (
    <div className="min-h-screen bg-background flex">
      {/* Left: decorative panel (desktop) */}
      <div className="hidden lg:flex flex-col w-[480px] bg-primary p-10 relative overflow-hidden">
        <div className="flex items-center gap-3 relative z-10">
          <SafeTagLogo className="h-9 w-9 rounded-2xl bg-background p-1 shadow-sm" />
          <span className="text-xl font-bold text-white">SafeTag</span>
        </div>

        <div className="flex-1 flex flex-col justify-center relative z-10 space-y-8">
          <div className="space-y-4">
            <h1 className="text-4xl font-extrabold text-white leading-tight">
              소중한 물건을
              <br />
              안전하게 지키세요.
            </h1>
            <p className="text-primary-foreground/80 text-lg leading-relaxed">
              SafeTag의 QR 태그 하나로<br />
              분실물을 빠르게 찾아올 수 있습니다.
            </p>
          </div>

          <div className="space-y-3">
            {[
              "개인정보 노출 없이 연락 가능",
              "QR 스캔 즉시 주인에게 알림",
              "무제한 물건 등록",
            ].map((item) => (
              <div key={item} className="flex items-center gap-3">
                <div className="h-5 w-5 rounded-full bg-white/20 flex items-center justify-center shrink-0">
                  <ShieldCheck className="h-3 w-3 text-white" />
                </div>
                <span className="text-white/90 text-sm">{item}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Decorative circles */}
        <div className="absolute -bottom-20 -right-20 h-72 w-72 rounded-full bg-white/5" />
        <div className="absolute -top-10 -right-10 h-48 w-48 rounded-full bg-white/5" />
        <div className="absolute bottom-40 -left-12 h-32 w-32 rounded-full bg-white/5" />
      </div>

      {/* Right: login form */}
      <div className="flex-1 flex flex-col">
        {/* Mobile header */}
        <div className="flex items-center justify-between p-4 md:p-6">
          <Link href="/landing" className="flex items-center gap-2 text-muted-foreground hover:text-foreground transition-colors text-sm">
            <ArrowLeft className="h-4 w-4" />
            홈으로
          </Link>
          <ThemeToggle />
        </div>

        {/* Card */}
        <div className="flex-1 flex items-center justify-center p-6">
          <div className="w-full max-w-sm space-y-8">
            {/* Logo (mobile) */}
            <div className="lg:hidden flex flex-col items-center gap-3">
              <SafeTagLogo className="h-14 w-14 rounded-3xl bg-background p-1 shadow-soft-lg" />
              <span className="text-2xl font-bold">SafeTag</span>
            </div>

            <div className="space-y-2">
              <h2 className="text-2xl font-bold">환영합니다!</h2>
              <p className="text-muted-foreground text-sm">
                계속하려면 로그인하거나 새 계정을 만드세요.
              </p>
            </div>

            {/* Social Login */}
            <div className="space-y-3">
              <Button
                variant="outline"
                className="w-full h-12 gap-3 rounded-2xl text-sm font-semibold border-2 hover:border-primary/30 hover:bg-primary/5 transition-all"
                onClick={handleGoogleSignIn}
                disabled={isSigningIn !== null}
              >
                {isSigningIn === "google" ? (
                  <Loader2 className="h-5 w-5 animate-spin" />
                ) : (
                  /* Google icon */
                  <svg viewBox="0 0 24 24" className="h-5 w-5" xmlns="http://www.w3.org/2000/svg">
                    <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74-3.28-8.09z" fill="#4285F4"/>
                    <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
                    <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/>
                    <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
                  </svg>
                )}
                {isSigningIn === "google" ? "로그인 중..." : "Google로 계속하기"}
              </Button>

              <Button
                type="button"
                className="w-full h-12 gap-3 rounded-2xl text-sm font-semibold border-2 border-[#FEE500] bg-[#FEE500] text-[#191919] hover:bg-[#FEE500]/90 hover:border-[#FEE500]/90 transition-all"
                onClick={handleKakaoSignIn}
                disabled={isSigningIn !== null}
              >
                {isSigningIn === "kakao" ? (
                  <Loader2 className="h-5 w-5 animate-spin" />
                ) : (
                  <span className="h-5 w-5 rounded-full bg-[#191919] text-[#FEE500] flex items-center justify-center text-[11px] font-black leading-none">
                    K
                  </span>
                )}
                {isSigningIn === "kakao" ? "로그인 중..." : "카카오로 계속하기"}
              </Button>
            </div>

            <div className="relative">
              <div className="absolute inset-0 flex items-center">
                <Separator />
              </div>
              <div className="relative flex justify-center text-xs uppercase">
                <span className="bg-background px-3 text-muted-foreground">또는</span>
              </div>
            </div>

            {/* Email login placeholder */}
            <div className="space-y-3">
              <div className="rounded-2xl border border-border p-4 bg-muted/30">
                <p className="text-sm text-center text-muted-foreground">
                  이메일 로그인은 곧 지원됩니다.
                  <br />
                  지금은 Google 또는 카카오 로그인을 이용해주세요.
                </p>
              </div>
            </div>

            {/* Terms */}
            <p className="text-xs text-muted-foreground text-center leading-relaxed">
              로그인하면 SafeTag의{" "}
              <Link href="/terms" className="underline hover:text-foreground transition-colors">이용약관</Link>
              {" "}및{" "}
              <Link href="/privacy" className="underline hover:text-foreground transition-colors">개인정보처리방침</Link>
              에 동의하는 것으로 간주됩니다.
            </p>

            {/* Trust badges */}
            <div className="flex items-center justify-center gap-4 pt-2">
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <ShieldCheck className="h-3.5 w-3.5 text-success" />
                <span>보안 연결</span>
              </div>
              <div className="h-3 w-px bg-border" />
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <ShieldCheck className="h-3.5 w-3.5 text-success" />
                <span>개인정보 보호</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
