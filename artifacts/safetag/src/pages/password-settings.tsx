import { useRef, useState } from "react"
import { Redirect, useLocation } from "wouter"
import { ArrowLeft, Eye, EyeOff, Loader2, LockKeyhole } from "lucide-react"
import { useAuth } from "@/hooks/use-auth"

const inputStyle: React.CSSProperties = { width: "100%", height: "52px", border: 0, borderRadius: "14px", background: "#F2F4F6", padding: "0 48px 0 16px", color: "#191F28", fontSize: "15px", boxSizing: "border-box", outline: "none" }

export default function PasswordSettingsPage() {
  const { user, loading, passwordStatus, updatePassword } = useAuth()
  const [, navigate] = useLocation()
  const [password, setPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const submitLockRef = useRef(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState(false)

  if (loading) return <div style={{ minHeight: "100dvh", display: "flex", alignItems: "center", justifyContent: "center", background: "#FFFFFF" }}><Loader2 size={28} color="#3182F6" className="animate-spin" /></div>
  if (!user) return <Redirect to="/login" />
  if (passwordStatus.isSocialAccount && !passwordStatus.verified) return <Redirect to="/password-verify" />

  const valid = password.length >= 8 && password === confirmPassword
  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!valid || submitLockRef.current) return
    submitLockRef.current = true
    setSubmitting(true)
    setError(null)
    setSuccess(false)
    try {
      await updatePassword(password)
      setPassword("")
      setConfirmPassword("")
      setSuccess(true)
    } catch (err) {
      setError(err instanceof Error ? err.message : "비밀번호를 변경하지 못했습니다.")
    } finally {
      submitLockRef.current = false
      setSubmitting(false)
    }
  }

  const fieldLabel: React.CSSProperties = { display: "block", fontSize: "13px", fontWeight: 650, color: "#4E5968", marginBottom: "8px" }

  return (
    <div style={{ minHeight: "100dvh", background: "#FFFFFF", color: "#191F28", padding: "calc(18px + env(safe-area-inset-top)) 22px calc(30px + env(safe-area-inset-bottom))", boxSizing: "border-box", display: "flex", flexDirection: "column" }}>
      <div style={{ maxWidth: "480px", width: "100%", margin: "0 auto", flex: 1 }}>
        <button type="button" onClick={() => navigate("/settings")} style={{ height: "42px", display: "flex", alignItems: "center", gap: "7px", border: 0, background: "transparent", color: "#4E5968", padding: 0, fontSize: "14px" }}><ArrowLeft size={19} />설정으로</button>
        <div style={{ marginTop: "42px", textAlign: "center", marginBottom: "34px" }}>
          <img src="/safetag-logo.png" alt="SafeTag" style={{ width: "58px", height: "58px", objectFit: "contain" }}  loading="lazy" onError={(event) => { event.currentTarget.style.visibility = "hidden"; }}/>
          <h1 style={{ margin: "14px 0 0", fontSize: "23px", fontWeight: 800, letterSpacing: "-0.03em" }}>비밀번호 변경</h1>
          <p style={{ margin: "9px 0 0", fontSize: "14px", lineHeight: 1.6, color: "#6B7684" }}>SafeTag 로그인에 사용할 비밀번호를 변경합니다.</p>
        </div>
        <form onSubmit={handleSubmit}>
          <div style={{ marginBottom: "17px" }}>
            <label htmlFor="new-password" style={fieldLabel}>새 비밀번호</label>
            <div style={{ position: "relative" }}><input id="new-password" type={showPassword ? "text" : "password"} value={password} onChange={e => setPassword(e.target.value)} placeholder="8자 이상" autoComplete="new-password" style={inputStyle} /><button type="button" aria-label={showPassword ? "비밀번호 숨기기" : "비밀번호 보기"} onClick={() => setShowPassword(v => !v)} style={{ position: "absolute", right: "3px", top: "3px", width: "46px", height: "46px", border: 0, background: "transparent", color: "#6B7684" }}>{showPassword ? <EyeOff size={18} /> : <Eye size={18} />}</button></div>
          </div>
          <div style={{ marginBottom: "17px" }}>
            <label htmlFor="confirm-password" style={fieldLabel}>새 비밀번호 확인</label>
            <div style={{ position: "relative" }}><input id="confirm-password" type={showConfirmPassword ? "text" : "password"} value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} placeholder="비밀번호를 다시 입력하세요" autoComplete="new-password" style={inputStyle} /><button type="button" aria-label={showConfirmPassword ? "비밀번호 숨기기" : "비밀번호 보기"} onClick={() => setShowConfirmPassword(v => !v)} style={{ position: "absolute", right: "3px", top: "3px", width: "46px", height: "46px", border: 0, background: "transparent", color: "#6B7684" }}>{showConfirmPassword ? <EyeOff size={18} /> : <Eye size={18} />}</button></div>
            {confirmPassword && password !== confirmPassword && <p style={{ margin: "7px 0 0", fontSize: "12px", color: "#E5484D" }}>비밀번호가 일치하지 않습니다.</p>}
          </div>
          {error && <div role="alert" style={{ borderRadius: "12px", background: "#FFF0F0", color: "#D64545", padding: "12px 14px", fontSize: "13px", marginBottom: "12px" }}>{error}</div>}
          {success && <div role="status" style={{ borderRadius: "12px", background: "#EFFAF3", color: "#16834A", padding: "12px 14px", fontSize: "13px", marginBottom: "12px" }}>비밀번호가 변경되었습니다.</div>}
          <button type="submit" disabled={!valid || submitting} style={{ width: "100%", height: "54px", border: 0, borderRadius: "16px", background: "#3182F6", color: "#FFFFFF", fontSize: "15px", fontWeight: 700, marginTop: "8px", display: "flex", alignItems: "center", justifyContent: "center", gap: "8px", opacity: !valid || submitting ? 0.45 : 1 }}>
            {submitting ? <Loader2 size={18} className="animate-spin" /> : <LockKeyhole size={17} />}{submitting ? "변경 중..." : "비밀번호 변경"}
          </button>
        </form>
      </div>
    </div>
  )
}
