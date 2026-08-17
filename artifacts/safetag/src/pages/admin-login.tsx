import { useEffect, useState } from "react"
import { Redirect } from "wouter"
import { Loader2, ShieldCheck } from "lucide-react"
import { Button } from "@/components/ui/button"
import { SafeTagLogo } from "@/components/ui/safetag-logo"
import { ThemeToggle } from "@/components/layout/theme-toggle"
import { useAdminAuth } from "@/hooks/use-admin-auth"

export default function AdminLoginPage() {
  const { user, loading, isAdmin, signInWithGoogle } = useAdminAuth()
  const [isSigningIn, setIsSigningIn] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    if (params.get("error") === "not_admin") {
      setError("관리자 권한이 없는 계정입니다.")
    }
  }, [])

  if (!loading && user && isAdmin) return <Redirect to="/admin" />

  const handleGoogleSignIn = async () => {
    setError(null)
    setIsSigningIn(true)
    try {
      const result = await signInWithGoogle()
      if (result.error) setError("Google 로그인을 시작하지 못했습니다.")
    } finally {
      setIsSigningIn(false)
    }
  }

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <header className="flex items-center justify-between p-4 md:p-6">
        <div className="flex items-center gap-2.5">
          <SafeTagLogo className="h-9 w-9 rounded-2xl bg-background p-1 shadow-sm" />
          <div>
            <p className="text-base font-bold leading-tight">SafeTag</p>
            <p className="text-xs text-muted-foreground">Admin</p>
          </div>
        </div>
        <ThemeToggle />
      </header>

      <main className="flex-1 flex items-center justify-center px-6 py-10">
        <div className="w-full max-w-sm space-y-8">
          <div className="text-center space-y-4">
            <div className="mx-auto h-16 w-16 rounded-3xl bg-primary/10 flex items-center justify-center">
              <ShieldCheck className="h-8 w-8 text-primary" />
            </div>
            <div className="space-y-2">
              <h1 className="text-2xl font-bold">SafeTag Admin</h1>
              <p className="text-muted-foreground text-sm">관리자 로그인</p>
            </div>
          </div>

          <div className="space-y-4">
            <Button
              variant="outline"
              className="w-full h-12 gap-3 rounded-2xl text-sm font-semibold border-2 hover:border-primary/30 hover:bg-primary/5 transition-all"
              onClick={handleGoogleSignIn}
              disabled={loading || isSigningIn}
            >
              {isSigningIn ? <Loader2 className="h-5 w-5 animate-spin" /> : <GoogleIcon />}
              {isSigningIn ? "로그인 중..." : "Google로 계속하기"}
            </Button>

            {error && (
              <div role="alert" className="rounded-2xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive text-center">
                {error}
              </div>
            )}

            <p className="text-xs text-muted-foreground text-center leading-relaxed">
              SafeTag 관리자 계정만 접근할 수 있습니다.
            </p>
          </div>
        </div>
      </main>
    </div>
  )
}

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92-3.28-4.74-3.28-8.09z" fill="#4285F4" />
      <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
      <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
      <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
    </svg>
  )
}
