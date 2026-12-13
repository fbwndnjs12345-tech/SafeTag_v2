import { useRef, useState } from "react"
import { Link, Redirect, useLocation } from "wouter"
import { ArrowLeft, Eye, EyeOff, Loader2, LockKeyhole } from "lucide-react"
import { useAuth } from "@/hooks/use-auth"
import { consumePendingAuthRedirect, getPendingAuthRedirect } from "@/lib/auth-redirect"

const inputStyle: React.CSSProperties = { width: "100%", height: "52px", border: 0, borderRadius: "14px", background: "#F2F4F6", padding: "0 48px 0 16px", color: "#191F28", fontSize: "15px", boxSizing: "border-box", outline: "none" }

export default function PasswordVerifyPage() {
  const { user, loading, passwordStatus, verifySafeTagPassword } = useAuth()
  const [, navigate] = useLocation()
  const [password, setPassword] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const submitLockRef = useRef(false)
  const [error, setError] = useState<string | null>(null)

  if (loading) return <div style={{ minHeight: "100dvh", display: "flex", alignItems: "center", justifyContent: "center", background: "#FFFFFF" }}><Loader2 size={28} color="#3182F6" className="animate-spin" /></div>
  if (!user) return <Redirect to="/login" />
  if (!passwordStatus.isSocialAccount) return <Redirect to="/dashboard" />
  if (!passwordStatus.configured) return <Redirect to="/signup" />
  if (passwordStatus.verified) return <Redirect to={getPendingAuthRedirect()} />

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!password || submitLockRef.current) return
    submitLockRef.current = true
    setSubmitting(true)
    setError(null)
    try {
      await verifySafeTagPassword(password)
      navigate(consumePendingAuthRedirect())
    } catch (err) {
      setError(err instanceof Error ? err.message : "비밀번호 인증에 실패했습니다.")
    } finally {
      submitLockRef.current = false
      setSubmitting(false)
    }
  }

  return (
    <div style={{ minHeight: "100dvh", background: "#FFFFFF", color: "#191F28", padding: "calc(18px + env(safe-area-inset-top)) 22px calc(30px + env(safe-area-inset-bottom))", boxSizing: "border-box", display: "flex", flexDirection: "column" }}>
      <div style={{ maxWidth: "480px", width: "100%", margin: "0 auto", flex: 1, display: "flex", flexDirection: "column" }}>
        <button type="button" onClick={() => navigate("/dashboard")} aria-label="뒤로가기" style={{ width: "42px", height: "42px", display: "flex", alignItems: "center", border: 0, background: "transparent", color: "#4E5968", padding: 0 }}><ArrowLeft size={22} /></button>
        <div style={{ margin: "auto 0", width: "100%" }}>
          <div style={{ textAlign: "center", marginBottom: "32px" }}>
            <img src="/safetag-logo.png" alt="SafeTag" style={{ width: "58px", height: "58px", objectFit: "contain" }}  loading="lazy" onError={(event) => { event.currentTarget.style.visibility = "hidden"; }}/>
            <div style={{ fontSize: "23px", fontWeight: 800, marginTop: "13px", letterSpacing: "-0.03em" }}>보안 확인</div>
            <p style={{ fontSize: "14px", lineHeight: 1.65, color: "#6B7684", margin: "10px 0 0" }}>일정 시간이 지나 추가 인증이 필요합니다.<br />SafeTag 비밀번호를 다시 입력해주세요.</p>
          </div>
          <form onSubmit={handleSubmit}>
            <label htmlFor="safetag-password" style={{ display: "block", fontSize: "13px", fontWeight: 650, color: "#4E5968", marginBottom: "8px" }}>SafeTag 계정 비밀번호</label>
            <div style={{ position: "relative" }}>
              <input id="safetag-password" type={showPassword ? "text" : "password"} value={password} onChange={e => setPassword(e.target.value)} placeholder="비밀번호를 입력하세요" autoComplete="current-password" autoFocus style={inputStyle} />
              <button type="button" aria-label={showPassword ? "비밀번호 숨기기" : "비밀번호 보기"} onClick={() => setShowPassword(v => !v)} style={{ position: "absolute", right: "3px", top: "3px", width: "46px", height: "46px", border: 0, background: "transparent", color: "#6B7684" }}>{showPassword ? <EyeOff size={18} /> : <Eye size={18} />}</button>
            </div>
            {error && <div role="alert" style={{ marginTop: "12px", borderRadius: "12px", padding: "12px 14px", background: "#FFF0F0", color: "#D64545", fontSize: "13px" }}>{error}</div>}
            <button type="submit" disabled={!password || submitting} style={{ width: "100%", height: "54px", border: 0, borderRadius: "16px", background: "#3182F6", color: "#FFFFFF", fontSize: "15px", fontWeight: 700, marginTop: "18px", display: "flex", alignItems: "center", justifyContent: "center", gap: "8px", opacity: !password || submitting ? 0.45 : 1 }}>
              {submitting ? <Loader2 size={18} className="animate-spin" /> : <LockKeyhole size={17} />}{submitting ? "인증 중..." : "다시 인증하기"}
            </button>
          </form>
          <div style={{ textAlign: "center", marginTop: "22px" }}>
            <p style={{ fontSize: "12px", color: "#6B7684", margin: "0 0 7px" }}>비밀번호를 잊으셨나요?</p>
            <p style={{ margin: 0, color: "#6B7684", fontSize: "13px", fontWeight: 600 }}>SafeTag 2단계 보안 비밀번호</p>
          </div>
          <p style={{ textAlign: "center", fontSize: "12px", lineHeight: 1.6, color: "#6B7684", marginTop: "26px" }}>인증이 완료되면 다시 일정 시간 동안 SafeTag 서비스를 이용할 수 있습니다.</p>
        </div>
      </div>
    </div>
  )
}
