import { useState } from "react";
import { Link, Redirect, useLocation } from "wouter";
import { Bell, Check, Eye, EyeOff, Loader2, LockKeyhole } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/hooks/use-auth";
import { SafeTagLogo } from "@/components/ui/safetag-logo";
import { getUserDisplayName } from "@/lib/user-display";
import { enableWebPush, isWebPushSupported } from "@/lib/web-push";

const TERMS_VERSION = "v1.3";
const PRIVACY_VERSION = "v1.05";

export default function SignupPage() {
  const { user, loading, onboardingCompleted, passwordStatus, setSafeTagPassword, completeSignup } = useAuth();
  const [, navigate] = useLocation();
  const [termsAgreed, setTermsAgreed] = useState(false);
  const [privacyAgreed, setPrivacyAgreed] = useState(false);
  const [pushEnabled, setPushEnabled] = useState(false);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const redirectTarget = (() => { const value = new URLSearchParams(window.location.search).get("redirect"); if (!value || !value.startsWith("/") || value.startsWith("//") || value.includes("\\")) return null; try { const url = new URL(value, window.location.origin); return url.origin === window.location.origin ? url.pathname + url.search + url.hash : null; } catch { return null; } })();

  if (loading) return <div className="min-h-screen flex items-center justify-center"><Loader2 className="h-7 w-7 animate-spin text-primary" /></div>;
  if (!user) return <Redirect to={redirectTarget ? "/login?redirect=" + encodeURIComponent(redirectTarget) : "/login"} />;
  if (onboardingCompleted && passwordStatus.configured) return <Redirect to={passwordStatus.isSocialAccount && !passwordStatus.verified ? "/password-verify" : (redirectTarget ?? "/dashboard")} />;
  const name = getUserDisplayName(user);
  const email = user.email ?? "이메일 정보 없음";
  const avatarUrl = typeof user.user_metadata?.avatar_url === "string" ? user.user_metadata.avatar_url : null;
  const isEmailAccount = !passwordStatus.isSocialAccount;
  const passwordMismatch = confirmPassword.length > 0 && password !== confirmPassword;
  const needsTerms = !onboardingCompleted;
  const valid = (isEmailAccount || (password.length >= 8 && password === confirmPassword)) && (!needsTerms || (termsAgreed && privacyAgreed));

  const handleComplete = async () => {
    if (!valid || submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      if (!isEmailAccount) await setSafeTagPassword(password);
      if (needsTerms) await completeSignup(TERMS_VERSION, PRIVACY_VERSION);

      // The permission request happens from the user's button click, so browsers
      // can legally show the notification permission prompt.
      if (pushEnabled && isWebPushSupported()) {
        try { await enableWebPush(user.id); } catch (pushError) {
          console.warn("SafeTag push opt-in was skipped", pushError);
        }
      }

      navigate(redirectTarget ?? "/dashboard");
    } catch (err) {
      setError(err instanceof Error ? err.message : "회원가입을 완료하지 못했습니다.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-5">
      <div className="w-full max-w-md space-y-7">
        <div className="flex flex-col items-center gap-3"><SafeTagLogo className="h-14 w-14 rounded-3xl bg-background p-1 shadow-soft-lg" /><span className="text-2xl font-bold">SafeTag</span></div>
        <div className="space-y-2 text-center"><h1 className="text-2xl font-bold">회원가입을 완료해주세요</h1><p className="text-sm text-muted-foreground">{isEmailAccount ? "이메일 인증이 완료되었습니다. 약관에 동의하면 SafeTag 이용을 시작할 수 있습니다." : "소셜 계정 인증이 완료되었습니다. 아래 정보를 확인하고 약관에 동의한 뒤 SafeTag 비밀번호를 설정해주세요."}</p></div>
        <div className="rounded-2xl border border-border p-5 space-y-4"><div className="flex items-center gap-4">{avatarUrl ? <img src={avatarUrl} alt="프로필" className="h-14 w-14 rounded-full object-cover" /> : <div className="h-14 w-14 rounded-full bg-muted flex items-center justify-center text-lg font-semibold">{name.slice(0, 1)}</div>}<div className="min-w-0"><p className="font-semibold truncate">{name}</p><p className="text-sm text-muted-foreground truncate">{email}</p></div></div></div>

        {!isEmailAccount && <div className="space-y-4"><div className="space-y-2"><Label htmlFor="safetag-signup-password">SafeTag 비밀번호</Label><div className="relative"><Input id="safetag-signup-password" type={showPassword ? "text" : "password"} value={password} onChange={(event) => setPassword(event.target.value)} placeholder="8자 이상" autoComplete="new-password" className="pr-11" /><button type="button" aria-label={showPassword ? "비밀번호 숨기기" : "비밀번호 보기"} className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-muted-foreground" onClick={() => setShowPassword((value) => !value)}>{showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button></div><p className="text-xs text-muted-foreground">비밀번호는 8자 이상으로 설정해주세요.</p></div><div className="space-y-2"><Label htmlFor="safetag-signup-password-confirm">비밀번호 확인</Label><div className="relative"><Input id="safetag-signup-password-confirm" type={showConfirmPassword ? "text" : "password"} value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} placeholder="비밀번호를 다시 입력하세요" autoComplete="new-password" className="pr-11" aria-invalid={passwordMismatch} /><button type="button" aria-label={showConfirmPassword ? "비밀번호 확인 숨기기" : "비밀번호 보기"} className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-muted-foreground" onClick={() => setShowConfirmPassword((value) => !value)}>{showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button></div>{passwordMismatch && <p className="text-xs text-destructive">비밀번호가 일치하지 않습니다.</p>}</div></div>}

        {needsTerms && <div className="space-y-3">
          <label className="flex items-start gap-3 cursor-pointer rounded-xl border border-border p-4"><input type="checkbox" className="mt-0.5 h-4 w-4 accent-primary" checked={termsAgreed} onChange={(e) => setTermsAgreed(e.target.checked)} /><span className="text-sm leading-relaxed"><Link href="/terms" target="_blank" className="font-medium underline">이용약관</Link>에 동의합니다. <span className="text-muted-foreground">(필수)</span></span></label>
          <label className="flex items-start gap-3 cursor-pointer rounded-xl border border-border p-4"><input type="checkbox" className="mt-0.5 h-4 w-4 accent-primary" checked={privacyAgreed} onChange={(e) => setPrivacyAgreed(e.target.checked)} /><span className="text-sm leading-relaxed"><Link href="/privacy" target="_blank" className="font-medium underline">개인정보 처리방침</Link>에 동의합니다. <span className="text-muted-foreground">(필수)</span></span></label>
        </div>}

        {needsTerms && isWebPushSupported() && <label className="flex items-start gap-3 cursor-pointer rounded-xl border border-primary/20 bg-primary/5 p-4">
          <input type="checkbox" className="mt-0.5 h-4 w-4 accent-primary" checked={pushEnabled} onChange={(e) => setPushEnabled(e.target.checked)} />
          <span className="min-w-0"><span className="flex items-center gap-2 text-sm font-medium"><Bell className="h-4 w-4" />휴대폰 푸시 알림 받기</span><span className="mt-1 block text-xs leading-5 text-muted-foreground">QR 스캔 등 중요한 SafeTag 알림을 휴대폰과 브라우저 알림으로 받아보세요. 나중에 설정에서 변경할 수 있습니다.</span></span>
        </label>}

        {error && <p className="rounded-xl border border-destructive/20 bg-destructive/5 px-3.5 py-3 text-sm text-destructive">{error}</p>}
        <Button className="w-full h-12 rounded-2xl" disabled={!valid || submitting} onClick={() => void handleComplete()}>{submitting ? <Loader2 className="h-5 w-5 animate-spin" /> : <><LockKeyhole className="h-4 w-4" /><Check className="h-4 w-4" /></>}{submitting ? "처리 중..." : "회원가입 완료"}</Button>
      </div>
    </div>
  );
}
