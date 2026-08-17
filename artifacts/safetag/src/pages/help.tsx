import { useMemo, useState } from "react"
import { ArrowLeft, ChevronRight, Search, Mail, HelpCircle } from "lucide-react"
import { Link } from "wouter"
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { SafeTagLogo } from "@/components/ui/safetag-logo"

const categories = [
  {
    id: "account",
    title: "계정 및 로그인",
    items: [
      ["SafeTag에는 어떻게 가입하나요?", "SafeTag는 Google, Kakao, Naver 등의 소셜 로그인을 이용해 가입할 수 있습니다.\n\n처음 로그인한 사용자는 SafeTag 가입 과정에서 이용약관과 개인정보 처리방침에 동의한 후 서비스를 이용할 수 있습니다."],
      ["Google, Kakao, Naver 계정을 모두 사용할 수 있나요?", "SafeTag에서 현재 지원하는 로그인 방식에 따라 이용할 수 있습니다."],
      ["로그인에 문제가 있습니다?", "인터넷 연결 상태와 브라우저를 확인한 후 다시 시도해주세요.\n문제가 계속되면 문의하기를 이용해주세요."],
    ],
  },
  {
    id: "items",
    title: "물품 관리",
    items: [
      ["등록한 물품 정보를 수정할 수 있나요?", "등록한 물품의 이름, 설명, 카테고리, 브랜드, 색상, 상태 및 이미지 등의 정보를 수정할 수 있습니다."],
      ["등록한 물품을 삭제할 수 있나요?", "물품 관리 화면에서 삭제할 수 있습니다."],
      ["\"내 물건\" 숫자는 무엇인가요?", "\"내 물건\" 옆의 숫자는 현재 로그인한 사용자가 등록한 실제 물품 개수입니다."],
    ],
  },
  {
    id: "qr",
    title: "QR 코드",
    items: [
      ["QR 코드를 어떻게 사용하나요?", "물품을 등록한 후 생성된 QR 코드를 물품에 부착하면 됩니다."],
      ["QR 디자인을 나중에 변경할 수 있나요?", "현재 SafeTag에서는 물품 등록 시 선택한 QR 디자인을 이후 변경할 수 없습니다."],
      ["QR 코드를 스캔하면 개인정보가 공개되나요?", "QR 스캔 화면에서는 분실물 반환에 필요한 공개 물품정보가 표시되며 회원의 이메일 주소, 이름 또는 프로필 사진을 직접 공개하지 않습니다."],
      ["QR 스캔 위치정보가 저장되나요?", "현재 SafeTag는 QR 스캔 시 스캔한 사람의 GPS 위치정보를 수집하거나 저장하지 않습니다."],
    ],
  },
  {
    id: "messages",
    title: "메시지",
    items: [
      ["QR을 스캔한 사람이 어떻게 연락하나요?", "QR 스캔 화면에서 제공되는 메시지 기능을 통해 물품 소유자에게 메시지를 보낼 수 있습니다."],
      ["메시지를 보내려면 회원가입이 필요한가요?", "현재 QR 스캔 후 메시지 기능은 비회원도 이용할 수 있습니다."],
      ["메시지로 개인정보가 공개되나요?", "SafeTag는 QR 스캔 화면에서 회원의 이메일 주소, 이름 또는 프로필 사진을 직접 공개하지 않는 방식으로 물품 소유자와 습득자를 연결합니다."],
    ],
  },
  {
    id: "settings",
    title: "설정 및 계정 관리",
    items: [
      ["연결된 로그인 계정은 어디서 확인하나요?", "현재 SafeTag의 프로필/계정 설정 화면에서 연결된 소셜 로그인 계정 정보를 확인할 수 있습니다. Google, Kakao, Naver 등 현재 연동된 로그인 제공자가 표시됩니다."],
      ["계정을 탈퇴할 수 있나요?", "설정 화면의 계정 삭제 기능을 이용할 수 있습니다."],
      ["계정을 탈퇴하려면 어떻게 해야 하나요?", "계정 삭제 화면에서 다음 두 문구를 정확하게 입력해야 합니다.\n\n탈퇴하겠습니다\n\n이 내용을 충분히 숙지하였습니다\n\n두 문구가 정확하게 일치해야 계정 삭제를 진행할 수 있습니다."],
      ["계정을 탈퇴하면 어떻게 되나요?", "현재 로그인한 SafeTag 계정과 연결된 데이터가 삭제됩니다.\n\n탈퇴 전에 필요한 물품 정보를 확인해주세요.\n\n법령에 따라 보존이 필요한 정보가 있는 경우 해당 법령에서 정한 기간 동안 보존될 수 있습니다."],
    ],
  },
  {
    id: "troubleshooting",
    title: "문제 해결",
    items: [
      ["QR 코드가 스캔되지 않습니다?", "QR 코드가 훼손되었거나 인쇄 상태가 좋지 않은 경우 정상적으로 스캔되지 않을 수 있습니다.\n\nQR 코드가 깨끗하게 보이는지 확인한 후 다시 스캔해주세요."],
      ["페이지가 정상적으로 표시되지 않습니다?", "페이지를 새로고침하고 인터넷 연결 상태를 확인해주세요.\n\n문제가 계속되면 다른 브라우저에서 다시 시도해주세요."],
      ["오류가 계속 발생합니다?", "문의하기를 통해 오류 상황을 알려주세요.\n\n가능하면 다음 정보를 함께 보내주세요.\n\n어떤 화면에서 문제가 발생했는지\n어떤 기능을 사용했는지\n오류가 발생한 과정\n표시된 오류 메시지\n\n비밀번호, 인증번호 등 민감한 정보는 절대 보내지 마세요."],
    ],
  },
] as const

export default function HelpPage() {
  const [query, setQuery] = useState("")
  const normalizedQuery = query.trim().toLowerCase()
  const filteredCategories = useMemo(() => categories.map((category) => ({
    ...category,
    items: category.items.filter(([question, answer]) => `${question} ${answer}`.toLowerCase().includes(normalizedQuery)),
  })).filter((category) => category.items.length > 0), [normalizedQuery])

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border/60 bg-background/80 backdrop-blur-xl">
        <div className="container mx-auto flex h-16 max-w-4xl items-center justify-between px-4 md:px-6">
          <Link href="/landing" className="flex items-center gap-2.5">
            <SafeTagLogo className="h-9 w-9 rounded-2xl bg-background p-1 shadow-sm" />
            <span className="text-xl font-bold tracking-tight">SafeTag</span>
          </Link>
          <Link href="/landing" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground">
            <ArrowLeft className="h-4 w-4" /> 홈으로
          </Link>
        </div>
      </header>

      <main className="container mx-auto max-w-4xl px-4 py-12 md:px-6 md:py-16">
        <div className="mb-10 space-y-3 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary"><HelpCircle className="h-6 w-6" /></div>
          <h1 className="text-3xl font-extrabold tracking-tight md:text-4xl">도움말 및 지원</h1>
          <p className="mx-auto max-w-2xl text-sm leading-relaxed text-muted-foreground md:text-base">SafeTag를 이용하면서 궁금한 점이나 문제가 있나요?<br />자주 묻는 질문과 문제 해결 방법을 확인해보세요.</p>
        </div>

        <div className="relative mx-auto mb-10 max-w-2xl">
          <Search className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="궁금한 내용을 검색해보세요" className="h-12 rounded-2xl pl-11" />
        </div>

        <div className="space-y-5">
          {filteredCategories.map((category) => (
            <Card key={category.id} id={category.id} className="overflow-hidden">
              <CardContent className="p-0">
                <div className="flex items-center gap-3 border-b border-border/60 px-5 py-4 md:px-6">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-muted"><ChevronRight className="h-4 w-4 text-muted-foreground" /></div>
                  <h2 className="text-base font-bold">{category.title}</h2>
                </div>
                <Accordion type="single" collapsible className="px-5 md:px-6">
                  {category.items.map(([question, answer], index) => (
                    <AccordionItem key={question} value={`${category.id}-${index}`}>
                      <AccordionTrigger className="text-sm font-semibold text-left">{question}</AccordionTrigger>
                      <AccordionContent className="whitespace-pre-line text-sm leading-7 text-muted-foreground">{answer}</AccordionContent>
                    </AccordionItem>
                  ))}
                </Accordion>
              </CardContent>
            </Card>
          ))}
          {filteredCategories.length === 0 && <Card><CardContent className="py-12 text-center text-sm text-muted-foreground">검색 결과가 없습니다.</CardContent></Card>}
        </div>

        <Card className="mt-10 border-primary/20 bg-primary/5">
          <CardContent className="flex flex-col items-center gap-4 p-7 text-center md:p-9">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-background text-primary shadow-sm"><Mail className="h-5 w-5" /></div>
            <div className="space-y-1.5"><h2 className="text-lg font-bold">원하는 답변을 찾지 못하셨나요?</h2><p className="text-sm text-muted-foreground">SafeTag 이용 중 문제가 있거나 궁금한 점이 있다면 문의해주세요.</p></div>
            <Button asChild><Link href="/contact">문의하기</Link></Button>
            <a href="mailto:support@safetag.kr" className="text-sm text-muted-foreground transition-colors hover:text-foreground">support@safetag.kr</a>
          </CardContent>
        </Card>
      </main>
    </div>
  )
}
