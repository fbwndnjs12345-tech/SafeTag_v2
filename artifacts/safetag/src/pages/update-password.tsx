import { useEffect, useState } from "react"
import { Link, useLocation } from "wouter"
import { CheckCircle2, Eye, EyeOff, Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { SafeTagLogo } from "@/components/ui/safetag-logo"
import { useAuth } from "@/hooks/use-auth"

export default function UpdatePasswordPage() {
  const { user, loading, updatePassword } = useAuth()
  const [, navigate] = useLocation()
  const [password, setPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [success, setSuccess] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!loading && !user) navigate("/login")
  }, [loading, user, navigate])

  const mismatch = confirmPassword.length > 0 && password !== confirmPassword
  const valid = password.length >= 8 && password === confirmPassword

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!valid || submitting) return
    setSubmitting(true)
    setError(null)
    try {
      await updatePassword(password)
      setSuccess(true)
    } catch (err) {
      setError(err instanceof Error ? err.message : "비밀번호를 변경하지 못했습니다.")
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) return <div className="min-h-screen flex items-center justify-center"><Loader2 className="h-7 w-7 animate-spin text-primary" /></div>

  return (
    <div className="min-h-screen bg-background flex items-center justify-center px-5 py-8">
      <div className="w-full max-w-md space-y-6">
        <div className="flex flex-col items-center gap-3"><SafeTagLogo className="h-14 w-14 rounded-3xl bg-background p-1 shadow-soft-lg" /><span className="text-2xl font-bold">SafeTag</span></div>
        <div className="space-y-2 text-center"><h1 className="text-2xl font-bold">새 비밀번호 설정</h1><p className="text-sm text-muted-foreground">새 비밀번호를 입력하면 계정 비밀번호가 변경됩니다.</p></div>
        {success ? <div className="space-y-4"><div className="flex gap-3 rounded-2xl border border-success/20 bg-success/5 p-4 text-sm text-success"><CheckCircle2 className="h-5 w-5 shrink-0" /><div><p className="font-medium">비밀번호가 변경되었습니다.</p><p className="mt-1 opacity-80">새 비밀번호로 다시 로그인해주세요.</p></div></div><Button asChild className="w-full h-11 rounded-xl"><Link href="/login">로그인으로 이동</Link></Button></div> : <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2"><Label htmlFor="new-password">새 비밀번호</Label><div className="relative"><Input id="new-password" type={showPassword ? "text" : "password"} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="8자 이상" autoComplete="new-password" className="pr-11" /><button type="button" className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-muted-foreground" aria-label={showPassword ? "비밀번호 숨기기" : "비밀번호 보기"} onClick={() => setShowPassword((value) => !value)}>{showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button></div></div>
          <div className="space-y-2"><Label htmlFor="confirm-password">비밀번호 확인</Label><div className="relative"><Input id="confirm-password" type={showConfirm ? "text" : "password"} value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} placeholder="비밀번호를 다시 입력하세요" autoComplete="new-password" className="pr-11" aria-invalid={mismatch} /><button type="button" className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-muted-foreground" aria-label={showConfirm ? "비밀번호 확인 숨기기" : "비밀번호 확인 보기"} onClick={() => setShowConfirm((value) => !value)}>{showConfirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button></div>{mismatch && <p className="text-xs text-destructive">비밀번호가 일치하지 않습니다.</p>}</div>
          {error && <p className="rounded-xl border border-destructive/20 bg-destructive/5 px-3.5 py-3 text-sm text-destructive">{error}</p>}
          <Button type="submit" className="w-full h-11 rounded-xl" disabled={!valid || submitting}>{submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : null}{submitting ? "변경 중..." : "비밀번호 변경"}</Button>
        </form>}
      </div>
    </div>
  )
}
