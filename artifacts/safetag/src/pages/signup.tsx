import { useRef, useState } from "react"
import { Link, Redirect, useLocation } from "wouter"
import { Bell, Check, Eye, EyeOff, Loader2, LockKeyhole } from "lucide-react"
import { useAuth } from "@/hooks/use-auth"
import { getUserDisplayName } from "@/lib/user-display"
import { enableWebPush, isWebPushSupported } from "@/lib/web-push"
import { consumePendingAuthRedirect } from "@/lib/auth-redirect"

const TERMS_VERSION = "v1.3"
const PRIVACY_VERSION = "v1.05"

const inputStyle: React.CSSProperties = {
  width: "100%", height: "52px", border: 0, borderRadius: "14px", backgroundColor: "#F2F4F6",
  padding: "0 16px", color: "#191F28", fontSize: "15px", outline: "none", boxSizing: "border-box",
}

export default function SignupPage() {
  const { user, loading, onboardingCompleted, passwordStatus, setSafeTagPassword, completeSignup } = useAuth()
  const [, navigate] = useLocation()
  const [termsAgreed, setTermsAgreed] = useState(false)
  const [privacyAgreed, setPrivacyAgreed] = useState(false)
  const [pushEnabled, setPushEnabled] = useState(false)
  const [password, setPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const submitLockRef = useRef(false)
  const [error, setError] = useState<string | null>(null)

  if (loading) return <div style={{ minHeight: "100dvh", display: "flex", alignItems: "center", justifyContent: "center", background: "#FFFFFF" }}><Loader2 size={28} color="#3182F6" className="animate-spin" /></div>
  if (!user) return <Redirect to="/login" />
  if (onboardingCompleted && passwordStatus.configured) return <Redirect to={passwordStatus.isSocialAccount && !passwordStatus.verified ? "/password-verify" : "/dashboard"} />

  const name = getUserDisplayName(user)
  const email = user.email ?? "이메일 정보 없음"
  const avatarUrl = typeof user.user_metadata?.avatar_url === "string" ? user.user_metadata.avatar_url : null
  const isEmailAccount = !passwordStatus.isSocialAccount
  const passwordMismatch = confirmPassword.length > 0 && password !== confirmPassword
  const needsTerms = !onboardingCompleted
  const valid = (isEmailAccount || (password.length >= 8 && password === confirmPassword)) && (!needsTerms || (termsAgreed && privacyAgreed))

  const handleComplete = async () => {
    if (!valid || submitLockRef.current) return
    submitLockRef.current = true
    setSubmitting(true)
    setError(null)
    try {
      if (!isEmailAccount) await setSafeTagPassword(password)
      if (needsTerms) await completeSignup(TERMS_VERSION, PRIVACY_VERSION)
      if (pushEnabled && isWebPushSupported()) {
        try { await enableWebPush(user.id) } catch (pushError) { console.warn("SafeTag push opt-in was skipped", pushError) }
      }
      navigate(consumePendingAuthRedirect())
    } catch (err) {
      setError(err instanceof Error ? err.message : "회원가입을 완료하지 못했습니다.")
    } finally {
      submitLockRef.current = false
      setSubmitting(false)
    }
  }

  const fieldLabel: React.CSSProperties = { display: "block", marginBottom: "8px", fontSize: "13px", fontWeight: 650, color: "#4E5968" }
  const cardStyle: React.CSSProperties = { border: "1px solid #E5E8EB", borderRadius: "16px", padding: "16px", background: "#FFFFFF" }

  return (
    <div style={{ minHeight: "100dvh", background: "#FFFFFF", color: "#191F28", padding: "calc(24px + env(safe-area-inset-top)) 22px calc(112px + env(safe-area-inset-bottom))", boxSizing: "border-box" }}>
      <div style={{ maxWidth: "480px", width: "100%", margin: "0 auto" }}>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "9px", margin: "8px 0 30px" }}>
          <img src="/safetag-logo.png" alt="SafeTag" style={{ width: "58px", height: "58px", objectFit: "contain" }} />
          <span style={{ fontSize: "23px", fontWeight: 800, letterSpacing: "-0.03em" }}>SafeTag</span>
        </div>
        <div style={{ textAlign: "center", marginBottom: "24px" }}>
          <h1 style={{ fontSize: "23px", lineHeight: 1.35, fontWeight: 750, letterSpacing: "-0.04em", margin: 0 }}>회원가입을 완료해주세요</h1>
          <p style={{ margin: "9px 0 0", fontSize: "14px", lineHeight: 1.6, color: "#6B7684" }}>{isEmailAccount ? "이메일 인증이 완료되었습니다. 약관에 동의하면 SafeTag 이용을 시작할 수 있습니다." : "소셜 계정 인증이 완료되었습니다. 약관에 동의하고 SafeTag 비밀번호를 설정해주세요."}</p>
        </div>

        <div style={{ ...cardStyle, display: "flex", alignItems: "center", gap: "13px", marginBottom: "20px" }}>
          {avatarUrl ? <img src={avatarUrl} alt="프로필" style={{ width: "48px", height: "48px", borderRadius: "50%", objectFit: "cover" }} /> : <div style={{ width: "48px", height: "48px", borderRadius: "50%", background: "#F2F4F6", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 700, fontSize: "18px" }}>{name.slice(0, 1)}</div>}
          <div style={{ minWidth: 0 }}><div style={{ fontWeight: 700, fontSize: "15px" }}>{name}</div><div style={{ marginTop: "4px", color: "#6B7684", fontSize: "13px", overflow: "hidden", textOverflow: "ellipsis" }}>{email}</div></div>
        </div>

        {!isEmailAccount && <div style={{ display: "flex", flexDirection: "column", gap: "15px", marginBottom: "22px" }}>
          <div><label htmlFor="safetag-signup-password" style={fieldLabel}>SafeTag 비밀번호</label><div style={{ position: "relative" }}><input id="safetag-signup-password" type={showPassword ? "text" : "password"} value={password} onChange={e => setPassword(e.target.value)} placeholder="8자 이상" autoComplete="new-password" style={{ ...inputStyle, paddingRight: "52px" }} /><button type="button" aria-label={showPassword ? "비밀번호 숨기기" : "비밀번호 보기"} onClick={() => setShowPassword(v => !v)} style={{ position: "absolute", right: "4px", top: "4px", width: "44px", height: "44px", border: 0, background: "transparent", color: "#6B7684" }}>{showPassword ? <EyeOff size={18} /> : <Eye size={18} />}</button></div><p style={{ margin: "7px 0 0", fontSize: "12px", color: "#6B7684" }}>비밀번호는 8자 이상으로 설정해주세요.</p></div>
          <div><label htmlFor="safetag-signup-password-confirm" style={fieldLabel}>비밀번호 확인</label><div style={{ position: "relative" }}><input id="safetag-signup-password-confirm" type={showConfirmPassword ? "text" : "password"} value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} placeholder="비밀번호를 다시 입력하세요" autoComplete="new-password" aria-invalid={passwordMismatch} style={{ ...inputStyle, paddingRight: "52px" }} /><button type="button" aria-label={showConfirmPassword ? "비밀번호 확인 숨기기" : "비밀번호 보기"} onClick={() => setShowConfirmPassword(v => !v)} style={{ position: "absolute", right: "4px", top: "4px", width: "44px", height: "44px", border: 0, background: "transparent", color: "#6B7684" }}>{showConfirmPassword ? <EyeOff size={18} /> : <Eye size={18} />}</button></div>{passwordMismatch && <p style={{ margin: "7px 0 0", fontSize: "12px", color: "#E5484D" }}>비밀번호가 일치하지 않습니다.</p>}</div>
        </div>}

        {needsTerms && <div style={{ display: "flex", flexDirection: "column", gap: "10px", marginBottom: "16px" }}>
          <label style={{ ...cardStyle, display: "flex", alignItems: "flex-start", gap: "10px", cursor: "pointer" }}><input type="checkbox" checked={termsAgreed} onChange={e => setTermsAgreed(e.target.checked)} style={{ width: "18px", height: "18px", marginTop: "2px", accentColor: "#3182F6" }} /><span style={{ fontSize: "13px", lineHeight: 1.6 }}><Link href="/terms" target="_blank" style={{ fontWeight: 700, textDecoration: "underline" }}>이용약관</Link>에 동의합니다. <span style={{ color: "#6B7684" }}>(필수)</span></span></label>
          <label style={{ ...cardStyle, display: "flex", alignItems: "flex-start", gap: "10px", cursor: "pointer" }}><input type="checkbox" checked={privacyAgreed} onChange={e => setPrivacyAgreed(e.target.checked)} style={{ width: "18px", height: "18px", marginTop: "2px", accentColor: "#3182F6" }} /><span style={{ fontSize: "13px", lineHeight: 1.6 }}><Link href="/privacy" target="_blank" style={{ fontWeight: 700, textDecoration: "underline" }}>개인정보 처리방침</Link>에 동의합니다. <span style={{ color: "#6B7684" }}>(필수)</span></span></label>
        </div>}

        {needsTerms && isWebPushSupported() && <label style={{ ...cardStyle, display: "flex", gap: "10px", alignItems: "flex-start", marginBottom: "16px", cursor: "pointer", background: "#F8FAFF" }}><input type="checkbox" checked={pushEnabled} onChange={e => setPushEnabled(e.target.checked)} style={{ width: "18px", height: "18px", marginTop: "2px", accentColor: "#3182F6" }} /><span style={{ fontSize: "13px", lineHeight: 1.55 }}><span style={{ display: "flex", alignItems: "center", gap: "6px", fontWeight: 700 }}><Bell size={15} />휴대폰 푸시 알림 받기</span><span style={{ display: "block", marginTop: "4px", color: "#6B7684" }}>QR 스캔 등 중요한 알림을 받아보세요. 나중에 설정에서 변경할 수 있습니다.</span></span></label>}

        {error && <div role="alert" style={{ borderRadius: "12px", background: "#FFF0F0", color: "#D64545", padding: "12px 14px", fontSize: "13px", lineHeight: 1.5, marginBottom: "14px" }}>{error}</div>}
      </div>

      <div style={{ position: "fixed", left: 0, right: 0, bottom: 0, padding: "14px 22px calc(14px + env(safe-area-inset-bottom))", background: "rgba(255,255,255,0.96)", borderTop: "1px solid #F2F4F6", boxSizing: "border-box" }}>
        <div style={{ maxWidth: "480px", margin: "0 auto" }}>
          <button type="button" disabled={!valid || submitting} onClick={() => void handleComplete()} style={{ width: "100%", height: "54px", border: 0, borderRadius: "16px", background: "#3182F6", color: "#FFFFFF", fontSize: "15px", fontWeight: 700, display: "flex", alignItems: "center", justifyContent: "center", gap: "8px", opacity: !valid || submitting ? 0.45 : 1, cursor: !valid || submitting ? "not-allowed" : "pointer" }}>
            {submitting ? <Loader2 size={19} className="animate-spin" /> : <><LockKeyhole size={17} /><Check size={17} /></>}{submitting ? "처리 중..." : "회원가입 완료"}
          </button>
        </div>
      </div>
    </div>
  )
}
