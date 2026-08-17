import { useMemo, useState } from "react"
import { ArrowLeft, Mail, Send } from "lucide-react"
import { Link } from "wouter"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { SafeTagLogo } from "@/components/ui/safetag-logo"

const contactTypes = ["로그인 및 계정", "물품 관리", "QR 코드", "메시지", "오류 및 버그", "개인정보 관련 문의", "서비스 이용 문의", "기타"]

export default function ContactPage() {
  const [type, setType] = useState(contactTypes[0])
  const [subject, setSubject] = useState("")
  const [message, setMessage] = useState("")
  const [email, setEmail] = useState("")
  const mailto = useMemo(() => {
    const mailSubject = subject.trim() || type
    const body = [
      `문의 유형: ${type}`,
      `문의 제목: ${subject.trim() || "(미입력)"}`,
      `답변 이메일: ${email.trim() || "(미입력)"}`,
      "",
      message.trim() || "(미입력)",
    ].join("\n")
    return `mailto:support@safetag.kr?subject=${encodeURIComponent(`[SafeTag 문의] ${mailSubject}`)}&body=${encodeURIComponent(body)}`
  }, [type, subject, message, email])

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
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary"><Mail className="h-6 w-6" /></div>
          <h1 className="text-3xl font-extrabold tracking-tight md:text-4xl">문의하기</h1>
          <p className="text-sm text-muted-foreground md:text-base">SafeTag 이용 중 궁금한 점이나 문제가 있다면 문의해주세요.</p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">문의 내용</CardTitle>
            <CardDescription>문의 내용을 작성한 뒤 이메일로 문의를 보내주세요.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="space-y-2">
              <Label>문의 유형</Label>
              <Select value={type} onValueChange={setType}>
                <SelectTrigger><SelectValue placeholder="문의 유형을 선택해주세요" /></SelectTrigger>
                <SelectContent>{contactTypes.map((item) => <SelectItem key={item} value={item}>{item}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-2"><Label htmlFor="contact-subject">문의 제목</Label><Input id="contact-subject" value={subject} onChange={(event) => setSubject(event.target.value)} placeholder="문의 제목을 입력해주세요." /></div>
            <div className="space-y-2"><Label htmlFor="contact-message">문의 내용</Label><Textarea id="contact-message" value={message} onChange={(event) => setMessage(event.target.value)} placeholder="문의하실 내용을 자세히 입력해주세요." className="min-h-40 resize-y rounded-2xl" /></div>
            <div className="space-y-2"><Label htmlFor="contact-email">이메일</Label><Input id="contact-email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="답변을 받을 이메일 주소를 입력해주세요." /></div>
            <p className="rounded-2xl bg-muted/50 px-4 py-3 text-xs leading-5 text-muted-foreground">문의 내용에 비밀번호, 인증번호, 주민등록번호 등 불필요한 개인정보나 민감한 정보를 입력하지 마세요.</p>
            <Button asChild className="w-full gap-2"><a href={mailto}><Send className="h-4 w-4" />support@safetag.kr로 문의하기</a></Button>
          </CardContent>
        </Card>

        <p className="mt-6 text-center text-sm text-muted-foreground">문의 이메일: <a href="mailto:support@safetag.kr" className="transition-colors hover:text-foreground">support@safetag.kr</a></p>
      </main>
    </div>
  )
}
