import { useState } from "react"
import { Redirect, useLocation } from "wouter"
import { Eye, EyeOff, Loader2, LockKeyhole } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { SafeTagLogo } from "@/components/ui/safetag-logo"
import { useAuth } from "@/hooks/use-auth"
import { consumePendingAuthRedirect, getPendingAuthRedirect } from "@/lib/auth-redirect"

export default function PasswordVerifyPage() {
  const { user, loading, passwordStatus, verifySafeTagPassword } = useAuth()
  const [, navigate] = useLocation()
  const [password, setPassword] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (loading) return <div className="min-h-screen flex items-center justify-center"><Loader2 className="h-7 w-7 animate-spin text-primary" /></div>
  if (!user) return <Redirect to="/login" />
  if (!passwordStatus.isSocialAccount) return <Redirect to="/dashboard" />
  if (!passwordStatus.configured) return <Redirect to="/signup" />
  if (passwordStatus.verified) return <Redirect to={getPendingAuthRedirect()} />

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!password || submitting) return
    setSubmitting(true)
    setError(null)
    try {
      await verifySafeTagPassword(password)
      navigate(consumePendingAuthRedirect())
    } catch (err) {
      setError(err instanceof Error ? err.message : "비밀번호 인증에 실패했습니다.")
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="min-h-screen bg-background flex items-center justify-center px-5 py-8">
      <div className="w-full max-w-md space-y-7">
        <div className="flex flex-col items-center gap-3"><SafeTagLogo className="h-14 w-14 rounded-3xl bg-background p-1 shadow-soft-lg" /><span className="text-2xl font-bold">SafeTag</span></div>
        <div className="space-y-2 text-center"><h1 className="text-2xl font-bold">보안을 위해 비밀번호를 다시 확인해주세요.</h1><p className="text-sm text-muted-foreground">일정 시간이 지나 추가 인증이 필요합니다. SafeTag 비밀번호를 다시 입력해주세요.</p></div>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2"><Label htmlFor="safetag-password">SafeTag 계정 비밀번호</Label><div className="relative"><LockKeyhole className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" /><Input id="safetag-password" type={showPassword ? "text" : "password"} value={password} onChange={(event) => setPassword(event.target.value)} placeholder="비밀번호를 입력하세요" autoComplete="current-password" className="pl-10 pr-11" autoFocus /><button type="button" aria-label={showPassword ? "비밀번호 숨기기" : "비밀번호 보기"} className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-muted-foreground hover:text-foreground" onClick={() => setShowPassword((value) => !value)}>{showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button></div></div>
          {error && <p className="rounded-xl border border-destructive/20 bg-destructive/5 px-3.5 py-3 text-sm text-destructive">{error}</p>}
          <Button type="submit" className="w-full h-11 rounded-xl" disabled={!password || submitting}>{submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <LockKeyhole className="h-4 w-4" />}{submitting ? "인증 중..." : "다시 인증하기"}</Button>
        </form>
        <div className="space-y-2 text-center">
          <p className="text-xs text-muted-foreground">비밀번호를 잊으셨나요?</p>
          <button type="button" onClick={() => navigate("/forgot-password")} className="min-h-11 px-3 text-sm font-medium text-primary underline underline-offset-4 hover:text-primary/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 rounded-md">
            비밀번호 재설정
          </button>
        </div>
        <p className="text-xs leading-relaxed text-center text-muted-foreground">인증이 완료되면 다시 일정 시간 동안 SafeTag 서비스를 이용할 수 있습니다.</p>
      </div>
    </div>
  )
}
