import { useState } from "react"
import { Link, Redirect, useLocation } from "wouter"
import { ArrowLeft, Eye, EyeOff, Loader2, LockKeyhole } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { SafeTagLogo } from "@/components/ui/safetag-logo"
import { useAuth } from "@/hooks/use-auth"

export default function PasswordSettingsPage() {
  const { user, loading, passwordStatus, updatePassword } = useAuth()
  const [, navigate] = useLocation()
  const [password, setPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState(false)

  if (loading) return <div className="min-h-screen flex items-center justify-center"><Loader2 className="h-7 w-7 animate-spin text-primary" /></div>
  if (!user) return <Redirect to="/login" />
  if (passwordStatus.isSocialAccount && !passwordStatus.verified) return <Redirect to="/password-verify" />

  const valid = password.length >= 8 && password === confirmPassword

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!valid || submitting) return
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
      setSubmitting(false)
    }
  }

  return (
    <div className="min-h-screen bg-background flex items-center justify-center px-5 py-8">
      <div className="w-full max-w-md space-y-7">
        <div><Link href="/dashboard/settings" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="h-4 w-4" />설정으로</Link></div>
        <div className="flex flex-col items-center gap-3"><SafeTagLogo className="h-14 w-14 rounded-3xl bg-background p-1 shadow-soft-lg" /><span className="text-2xl font-bold">SafeTag</span></div>
        <div className="space-y-2 text-center"><h1 className="text-2xl font-bold">비밀번호 변경</h1><p className="text-sm text-muted-foreground">SafeTag 로그인에 사용할 비밀번호를 변경합니다.</p></div>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2"><Label htmlFor="new-password">새 비밀번호</Label><div className="relative"><Input id="new-password" type={showPassword ? "text" : "password"} value={password} onChange={(event) => setPassword(event.target.value)} placeholder="8자 이상" autoComplete="new-password" className="pr-11" /><button type="button" aria-label={showPassword ? "비밀번호 숨기기" : "비밀번호 보기"} className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-muted-foreground" onClick={() => setShowPassword((value) => !value)}>{showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button></div></div>
          <div className="space-y-2"><Label htmlFor="confirm-password">새 비밀번호 확인</Label><div className="relative"><Input id="confirm-password" type={showConfirmPassword ? "text" : "password"} value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} placeholder="비밀번호를 다시 입력하세요" autoComplete="new-password" className="pr-11" /> <button type="button" aria-label={showConfirmPassword ? "비밀번호 숨기기" : "비밀번호 보기"} className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-muted-foreground" onClick={() => setShowConfirmPassword((value) => !value)}>{showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button></div>{confirmPassword && password !== confirmPassword && <p className="text-xs text-destructive">비밀번호가 일치하지 않습니다.</p>}</div>
          {error && <p className="rounded-xl border border-destructive/20 bg-destructive/5 px-3.5 py-3 text-sm text-destructive">{error}</p>}
          {success && <p className="rounded-xl border border-success/20 bg-success/5 px-3.5 py-3 text-sm text-success">비밀번호가 변경되었습니다.</p>}
          <Button type="submit" className="w-full h-11 rounded-xl" disabled={!valid || submitting}>{submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <LockKeyhole className="h-4 w-4" />}{submitting ? "변경 중..." : "비밀번호 변경"}</Button>
        </form>
        <Button variant="ghost" className="w-full" onClick={() => navigate("/dashboard/settings")}>설정으로 돌아가기</Button>
      </div>
    </div>
  )
}
