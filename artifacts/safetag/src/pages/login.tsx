import { useEffect, useState } from "react"
import { Link, Redirect, useLocation } from "wouter"
import { ArrowLeft, Loader2 } from "lucide-react"
import { useAuth } from "@/hooks/use-auth"
import { getSafeAuthRedirect, savePendingAuthRedirect } from "@/lib/auth-redirect"

type Provider = "apple" | "kakao" | "google"

export default function LoginPage() {
  const { user, loading, onboardingCompleted, signInWithApple, signInWithGoogle, signInWithKakao } = useAuth()
  const [, navigate] = useLocation()
  const redirectTarget = getSafeAuthRedirect(new URLSearchParams(window.location.search).get("redirect"))
  const [isSigningIn, setIsSigningIn] = useState<Provider | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (redirectTarget) savePendingAuthRedirect(redirectTarget)
  }, [redirectTarget])

  if (!loading && user && onboardingCompleted === false) return <Redirect to="/signup" />
  if (!loading && user && onboardingCompleted === true) return <Redirect to={redirectTarget ?? "/dashboard"} />

  const startSignIn = async (provider: Provider) => {
    if (isSigningIn) return
    savePendingAuthRedirect(redirectTarget)
    setIsSigningIn(provider)
    setError(null)
    try {
      if (provider === "apple") await signInWithApple(redirectTarget ?? undefined)
      if (provider === "kakao") await signInWithKakao(redirectTarget ?? undefined)
      if (provider === "google") await signInWithGoogle(redirectTarget ?? undefined)
    } catch (err) {
      setError(err instanceof Error ? err.message : "로그인을 시작하지 못했습니다. 잠시 후 다시 시도해주세요.")
      setIsSigningIn(null)
    }
  }

  const buttonStyle = (backgroundColor: string, color: string, border?: string): React.CSSProperties => ({
    width: "100%", height: "54px", borderRadius: "16px", backgroundColor, color,
    border: border ?? "none", display: "flex", alignItems: "center", justifyContent: "center",
    gap: "12px", fontSize: "15.5px", fontWeight: 600, cursor: isSigningIn ? "wait" : "pointer",
    opacity: isSigningIn ? 0.72 : 1, boxSizing: "border-box",
  })

  return (
    <div style={{ minHeight: "100dvh", width: "100%", backgroundColor: "#FFFFFF", color: "#191F28", display: "flex", flexDirection: "column", padding: "calc(12px + env(safe-area-inset-top)) 24px calc(32px + env(safe-area-inset-bottom))", boxSizing: "border-box" }}>
      <div style={{ maxWidth: "480px", width: "100%", margin: "0 auto", flex: 1, display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
        <div>
          <button type="button" onClick={() => navigate("/")} aria-label="홈으로 돌아가기" style={{ width: "42px", height: "42px", display: "flex", alignItems: "center", justifyContent: "flex-start", border: 0, background: "transparent", color: "#4E5968", cursor: "pointer", padding: 0 }}>
            <ArrowLeft size={23} />
          </button>
        </div>

        <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "36px 0" }}>
          <div style={{ width: "92px", height: "92px", borderRadius: "26px", backgroundColor: "#FFFFFF", border: "1px solid #F2F4F6", boxShadow: "0 12px 32px rgba(25, 31, 40, 0.07)", display: "flex", alignItems: "center", justifyContent: "center", overflow: "hidden" }}>
            <img src="/safetag-logo.png" alt="SafeTag 로고" style={{ width: "54px", height: "54px", objectFit: "contain" }}  loading="lazy" onError={(event) => { event.currentTarget.style.visibility = "hidden"; }}/>
          </div>
          <div style={{ fontSize: "30px", fontWeight: 800, letterSpacing: "-0.03em", marginTop: "20px" }}>SafeTag</div>
          <div style={{ fontSize: "15.5px", fontWeight: 500, color: "#6B7684", marginTop: "8px", textAlign: "center" }}>내 물건을 지키는 가장 혁신적인 방법</div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "10px", width: "100%" }}>
          <button type="button" onClick={() => void startSignIn("apple")} disabled={isSigningIn !== null} style={buttonStyle("#000000", "#FFFFFF")}>
            {isSigningIn === "apple" ? <Loader2 size={20} className="animate-spin" /> : <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="currentColor"><path d="M16.37 12.26c.02 2.14 1.88 2.85 1.9 2.86-.02.05-.3 1.03-.98 2.04-.59.88-1.2 1.76-2.16 1.78-.94.02-1.25-.57-2.33-.57-1.08 0-1.42.55-2.31.59-.92.03-1.62-.95-2.22-1.82-1.21-1.76-2.13-4.97-.89-7.14.62-1.08 1.73-1.76 2.93-1.78.91-.02 1.77.62 2.33.62.56 0 1.61-.77 2.72-.66.47.02 1.79.19 2.64 1.43-.07.04-1.58.92-1.63 2.65ZM14.58 5.96c.49-.59.82-1.41.73-2.23-.71.03-1.57.47-2.08 1.06-.46.53-.86 1.37-.75 2.17.79.06 1.61-.4 2.1-1Z" /></svg>}
            Apple로 로그인
          </button>

          <button type="button" onClick={() => void startSignIn("kakao")} disabled={isSigningIn !== null} style={buttonStyle("#FEE500", "rgba(0,0,0,0.85)")}>
            {isSigningIn === "kakao" ? <Loader2 size={20} className="animate-spin" /> : <svg viewBox="0 0 24 24" width="21" height="21" aria-hidden="true"><path d="M12 3C6.48 3 2 6.55 2 10.93c0 2.82 1.85 5.28 4.65 6.68-.2.76-.72 2.75-.83 3.18-.13.53.2.52.41.38.17-.11 2.66-1.8 3.74-2.52.66.1 1.34.15 2.03.15 5.52 0 10-3.55 10-7.87S17.52 3 12 3Z" fill="#191919"/></svg>}
            카카오로 로그인
          </button>

          <button type="button" onClick={() => void startSignIn("google")} disabled={isSigningIn !== null} style={buttonStyle("#FFFFFF", "#191F28", "1px solid #E5E8EB")}>
            {isSigningIn === "google" ? <Loader2 size={20} className="animate-spin" /> : <svg viewBox="0 0 48 48" width="20" height="20" aria-hidden="true"><path fill="#4285F4" d="M43.6 24.5c0-1.4-.1-2.8-.4-4.1H24v7.8h11c-.5 2.5-1.9 4.6-4.1 6v5h6.6c3.9-3.6 6.1-8.8 6.1-14.7Z"/><path fill="#34A853" d="M24 44c5.5 0 10.1-1.8 13.5-4.8l-6.6-5c-1.8 1.2-4.1 2-6.9 2-5.3 0-9.8-3.6-11.4-8.4H5.8v5.2C9.2 39.5 16.1 44 24 44Z"/><path fill="#FBBC05" d="M12.6 27.8a12 12 0 0 1 0-7.6V15H5.8a20 20 0 0 0 0 18l6.8-5.2Z"/><path fill="#EA4335" d="M24 11.8c3 0 5.7 1 7.8 3.1l5.8-5.8C34.1 5.8 29.5 4 24 4 16.1 4 9.2 8.5 5.8 15l6.8 5.2c1.6-4.8 6.1-8.4 11.4-8.4Z"/></svg>}
            Google로 로그인
          </button>
          {error && <div role="alert" style={{ marginTop: "8px", borderRadius: "12px", padding: "13px 15px", backgroundColor: "#FFF0F0", color: "#D64545", fontSize: "13px", lineHeight: 1.5 }}>{error}</div>}
          <p style={{ margin: "12px 0 0", color: "#6B7684", fontSize: "12px", lineHeight: 1.6, textAlign: "center" }}>
            계속 진행하면 <Link href="/terms" style={{ color: "#6B7684", textDecoration: "underline" }}>이용약관</Link> 및 <Link href="/privacy" style={{ color: "#6B7684", textDecoration: "underline" }}>개인정보 처리방침</Link>에 동의하는 것으로 간주되지 않으며, 최초 이용 시 별도 동의 절차가 진행됩니다.
          </p>
        </div>
      </div>
    </div>
  )
}
