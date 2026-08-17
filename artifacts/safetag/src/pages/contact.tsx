import { useEffect, useState } from "react"
import { AlertCircle, ArrowLeft, CheckCircle2, Flag, Send } from "lucide-react"
import { Link } from "wouter"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { SafeTagLogo } from "@/components/ui/safetag-logo"
import { supabase } from "@/lib/supabase"
import { useAuth } from "@/hooks/use-auth"

const reportTypes = [
  "QR 코드/물품 신고",
  "부적절한 콘텐츠",
  "개인정보 노출",
  "사기/악용 의심",
  "기타",
] as const

const MAX_MESSAGE_LENGTH = 2_000

export default function ContactPage() {
  const { user } = useAuth()
  const [type, setType] = useState("")
  const [message, setMessage] = useState("")
  const [email, setEmail] = useState("")
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [error, setError] = useState("")

  useEffect(() => {
    if (!email && user?.email) setEmail(user.email)
  }, [user?.email, email])

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError("")

    const trimmedEmail = email.trim()
    const trimmedMessage = message.trim()

    if (!type) {
      setError("신고 유형을 선택해주세요.")
      return
    }
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError("올바른 이메일 주소를 입력해주세요.")
      return
    }
    if (trimmedMessage.length < 10) {
      setError("신고 내용은 10자 이상 입력해주세요.")
      return
    }
    if (trimmedMessage.length > MAX_MESSAGE_LENGTH) {
      setError(`신고 내용은 ${MAX_MESSAGE_LENGTH.toLocaleString()}자 이내로 입력해주세요.`)
      return
    }

    setIsSubmitting(true)
    try {
      const { error: invokeError } = await supabase.functions.invoke("submit-report", {
        body: {
          type,
          email: trimmedEmail,
          message: trimmedMessage,
          pageUrl: window.location.href,
        },
      })

      if (invokeError) throw invokeError
      setSubmitted(true)
    } catch (submitError) {
      console.error("Report submission failed", submitError)
      setError("신고를 보내지 못했습니다. 잠시 후 다시 시도해주세요.")
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border/60 bg-background/80 backdrop-blur-xl">
        <div className="container mx-auto flex h-16 max-w-3xl items-center justify-between px-4 md:px-6">
          <Link href="/landing" className="flex items-center gap-2.5">
            <SafeTagLogo className="h-9 w-9 rounded-2xl bg-background p-1 shadow-sm" />
            <span className="text-xl font-bold tracking-tight">SafeTag</span>
          </Link>
          <Link href="/help" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground">
            <ArrowLeft className="h-4 w-4" /> 도움말
          </Link>
        </div>
      </header>

      <main className="container mx-auto max-w-3xl px-4 py-12 md:px-6 md:py-16">
        <div className="mb-8 space-y-3 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary"><Flag className="h-6 w-6" /></div>
          <h1 className="text-3xl font-extrabold tracking-tight md:text-4xl">신고하기</h1>
          <p className="text-sm text-muted-foreground md:text-base">SafeTag에서 발견한 문제나 신고가 필요한 내용을 알려주세요.</p>
        </div>

        <Card>
          {submitted ? (
            <CardContent className="flex flex-col items-center px-6 py-14 text-center">
              <div className="mb-5 flex h-14 w-14 items-center justify-center rounded-full bg-success/10 text-success"><CheckCircle2 className="h-7 w-7" /></div>
              <h2 className="text-xl font-bold">신고가 접수되었습니다.</h2>
              <p className="mt-2 max-w-md text-sm leading-6 text-muted-foreground">보내주신 내용을 확인 후 필요한 조치를 진행하겠습니다.</p>
              <Link href="/landing" className="mt-7"><Button>랜딩 페이지로 돌아가기</Button></Link>
            </CardContent>
          ) : (
            <form onSubmit={handleSubmit}>
              <CardHeader>
                <CardTitle className="text-base">신고 내용</CardTitle>
                <CardDescription>신고 내용을 확인한 뒤 필요한 조치를 진행합니다.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-5">
                <div className="space-y-2">
                  <Label>신고 유형 <span className="text-destructive">*</span></Label>
                  <Select value={type} onValueChange={setType}>
                    <SelectTrigger><SelectValue placeholder="신고 유형을 선택해주세요" /></SelectTrigger>
                    <SelectContent>{reportTypes.map((item) => <SelectItem key={item} value={item}>{item}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="report-email">이메일 <span className="text-destructive">*</span></Label>
                  <Input id="report-email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="답변을 받을 이메일 주소를 입력해주세요." autoComplete="email" required />
                  <p className="text-xs text-muted-foreground">로그인한 경우 현재 계정 이메일이 기본으로 입력됩니다.</p>
                </div>
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-3">
                    <Label htmlFor="report-message">신고 내용 <span className="text-destructive">*</span></Label>
                    <span className="text-xs text-muted-foreground">{message.length.toLocaleString()} / {MAX_MESSAGE_LENGTH.toLocaleString()}</span>
                  </div>
                  <Textarea id="report-message" value={message} onChange={(event) => setMessage(event.target.value.slice(0, MAX_MESSAGE_LENGTH))} placeholder="신고 내용을 입력해주세요." className="min-h-40 resize-y rounded-2xl" minLength={10} maxLength={MAX_MESSAGE_LENGTH} required />
                </div>
                <div className="rounded-2xl bg-muted/50 px-4 py-3 text-xs leading-5 text-muted-foreground">
                  현재 신고 페이지의 URL이 신고 접수 정보에 함께 전달됩니다. 비밀번호, 인증번호, 주민등록번호 등 불필요한 개인정보나 민감한 정보는 입력하지 마세요.
                </div>
                {error && <div role="alert" className="flex items-start gap-2 rounded-2xl border border-destructive/20 bg-destructive/5 px-4 py-3 text-sm text-destructive"><AlertCircle className="mt-0.5 h-4 w-4 shrink-0" /><span>{error}</span></div>}
                <Button type="submit" className="w-full gap-2" disabled={isSubmitting}>
                  <Send className="h-4 w-4" />
                  {isSubmitting ? "신고 접수 중..." : "신고하기"}
                </Button>
              </CardContent>
            </form>
          )}
        </Card>
      </main>
    </div>
  )
}
