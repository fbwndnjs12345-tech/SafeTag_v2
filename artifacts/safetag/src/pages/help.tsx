import { useEffect, useMemo, useState } from "react"
import { ChevronRight, Search, Mail, HelpCircle, Package, QrCode, MessageCircle, UsersRound, Settings, AlertCircle, UserRound, ShieldCheck } from "lucide-react"
import type { LucideIcon } from "lucide-react"
import { Link } from "wouter"
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { SafeTagLogo } from "@/components/ui/safetag-logo"

type HelpItem = readonly [string, string]
type HelpCategory = {
  id: string
  title: string
  description: string
  icon: LucideIcon
  items: readonly HelpItem[]
}

const categories: readonly HelpCategory[] = [
  {
    id: "account",
    title: "계정 및 로그인",
    description: "가입, 로그인, 이메일 인증, 비밀번호 문제를 해결하세요.",
    icon: UserRound,
    items: [
      ["SafeTag에는 어떻게 가입하나요?", "현재 Google, Kakao, Naver 소셜 로그인과 이메일 회원가입을 사용할 수 있습니다.\n\n처음 로그인한 뒤 회원가입 완료 과정에서 이용약관과 개인정보 처리방침에 동의해야 서비스를 이용할 수 있습니다."],
      ["Google, Kakao, Naver로 로그인할 수 있나요?", "네. 로그인 화면에서 Google, Kakao, Naver 중 연결된 제공자를 선택해 로그인할 수 있습니다."],
      ["이메일로 회원가입하려면 어떻게 하나요?", "로그인 화면에서 ‘이메일로 회원가입’을 선택한 뒤 이름, 이메일, 8자 이상의 비밀번호를 입력하고 이용약관과 개인정보 처리방침에 동의하세요. 가입 후 이메일 인증을 완료해야 합니다."],
      ["이메일 인증 메일이 오지 않아요.", "입력한 이메일 주소가 정확한지 확인하고 스팸함을 확인해주세요. 메일 발송에는 잠시 시간이 걸릴 수 있습니다.\n\n‘인증 메일 다시 보내기’를 사용해 재전송할 수도 있습니다. 계속 문제가 발생하면 문의하기를 이용해주세요."],
      ["비밀번호를 잊어버렸어요.", "로그인 화면에서 ‘비밀번호를 잊으셨나요?’를 선택하세요. 가입한 이메일을 입력하면 비밀번호 재설정 링크를 받을 수 있습니다.\n\n재설정 메일이 보이지 않으면 스팸함을 확인해주세요."],
      ["로그인할 수 없어요.", "인터넷 연결과 브라우저 상태를 확인한 뒤 다시 시도해주세요. 이메일 로그인이라면 이메일과 비밀번호를 다시 확인하고, 소셜 로그인이라면 올바른 로그인 제공자를 선택했는지 확인해주세요.\n\n문제가 계속되면 문제가 발생한 화면과 오류 메시지를 함께 문의해주세요."],
    ],
  },
  {
    id: "items",
    title: "물건 관리",
    description: "물건을 등록하고 수정하고 삭제하는 방법을 확인하세요.",
    icon: Package,
    items: [
      ["물건을 어떻게 등록하나요?", "로그인 후 ‘내 물건’에서 ‘물건 등록’을 선택하세요. 물건 이름, 설명, 카테고리, 브랜드, 색상, 상태, 이미지를 입력한 뒤 저장하면 물건과 QR 코드가 생성됩니다."],
      ["등록한 물건 정보를 수정할 수 있나요?", "‘내 물건’에서 수정할 물건의 메뉴를 열고 ‘수정’을 선택하면 물건 이름, 설명, 카테고리, 브랜드, 색상, 상태, 이미지 등의 정보를 수정할 수 있습니다."],
      ["등록한 물건을 삭제할 수 있나요?", "네. ‘내 물건’에서 해당 물건의 메뉴를 열고 ‘삭제’를 선택할 수 있습니다. 삭제하기 전에 필요한 물품 정보가 있는지 확인해주세요."],
      ["물건 등록 한도는 어떻게 되나요?", "현재 기본 물건 등록 한도는 5개이며, ‘내 물건’ 화면에서 현재 등록 수와 한도에 도달했는지 확인할 수 있습니다. 등록 한도에 도달하면 새 물건을 등록할 수 없으며, 기존 물건을 삭제하면 다시 등록할 수 있습니다."],
      ["내 물건과 공동 사용 물품은 무엇인가요?", "‘내 물건’에는 본인이 등록한 물건과 다른 사용자가 공유한 공동 사용 물품을 함께 확인할 수 있습니다. 화면의 ‘내 물건’과 ‘공동 사용’ 구분으로 원하는 목록을 확인할 수 있습니다."],
      ["물건을 검색하거나 필터링할 수 있나요?", "‘내 물건’ 화면에서 물건 이름, 설명, 공유 물품의 소유자 이름 또는 이메일로 검색할 수 있습니다. 상태, 카테고리, 내 물건/공동 사용 구분으로도 필터링할 수 있습니다."],
    ],
  },
  {
    id: "qr",
    title: "QR 코드",
    description: "QR 코드 확인, 스캔, 공개 정보와 위치정보를 알아보세요.",
    icon: QrCode,
    items: [
      ["QR 코드는 어떻게 사용하나요?", "물건을 등록하면 해당 물건에 연결된 QR 코드가 생성됩니다. 생성된 QR 코드를 출력하거나 준비한 태그에 적용해 물건에 부착하면 됩니다."],
      ["QR 코드는 어디에서 확인하나요?", "‘내 물건’에서 물건을 선택하고 ‘보기’ 또는 자세히 보기로 들어가면 해당 물건의 QR 코드를 확인할 수 있습니다."],
      ["QR 코드를 스캔하면 무엇을 볼 수 있나요?", "공개 스캔 화면에서는 물건 이름, 카테고리, 상태, 설명, 등록된 이미지 등 현재 공개 설정에 따른 물품 정보가 표시됩니다. 회원의 이메일 주소, 이름, 프로필 사진을 QR 스캔 화면에서 직접 공개하지 않습니다."],
      ["QR을 스캔한 사람이 어떻게 연락하나요?", "QR 스캔 화면의 ‘주인에게 연락하기’를 통해 물품 소유자와 대화할 수 있습니다. QR 스캔 후 별도의 회원가입 없이 메시지를 보낼 수 있습니다."],
      ["QR 스캔 위치정보가 저장되나요?", "현재 SafeTag는 QR 스캔 시 위치정보 제공을 별도로 요청할 수 있습니다. 스캔한 사람이 위치정보 제공을 허용하면 스캔 위치가 저장되고 물품 소유자가 확인할 수 있습니다. 위치정보 제공을 허용하지 않아도 QR 스캔 자체는 계속 이용할 수 있습니다."],
      ["QR 코드가 작동하지 않아요.", "QR 코드가 훼손되었거나 인쇄 상태가 좋지 않으면 스캔되지 않을 수 있습니다. QR 코드가 깨끗하고 충분히 선명한지 확인한 뒤 다시 스캔해주세요. 물건의 QR이 비활성화되었거나 더 이상 유효하지 않은 경우에도 스캔 화면이 열리지 않을 수 있습니다."],
    ],
  },
  {
    id: "messages",
    title: "메시지",
    description: "습득자와 물품 소유자가 안전하게 연락하는 방법입니다.",
    icon: MessageCircle,
    items: [
      ["QR을 스캔한 사람이 메시지를 보낼 수 있나요?", "네. 공개 QR 스캔 화면에서 ‘주인에게 연락하기’를 선택하면 메시지를 작성할 수 있습니다. 현재 이 기능은 비회원도 이용할 수 있습니다."],
      ["메시지를 받으면 어디에서 확인하나요?", "로그인한 물품 소유자는 ‘메시지’ 화면에서 QR 스캔으로 시작된 대화를 확인할 수 있습니다."],
      ["메시지를 보냈는데 답이 없어요.", "SafeTag는 물품 소유자와 습득자를 연결하기 위한 메시지 기능을 제공하지만 실제 답변이나 물품 반환을 보장하지 않습니다. 잠시 기다린 뒤 필요한 경우 안전한 반환 방법을 다시 협의해주세요."],
      ["메시지에 개인정보를 적어도 되나요?", "연락을 위해 꼭 필요한 정보만 작성하고 주소, 인증번호, 비밀번호, 금융정보 등 민감한 개인정보는 보내지 않는 것을 권장합니다. SafeTag는 QR 스캔 화면에서 소유자의 이메일, 이름, 프로필 사진을 직접 공개하지 않습니다."],
      ["부적절한 메시지나 콘텐츠를 신고하고 싶어요.", "서비스 이용 중 신고가 필요한 문제나 콘텐츠를 발견했다면 ‘신고하기’ 페이지에서 내용을 제출할 수 있습니다. 신고할 때 문제 상황과 발생한 페이지 등 확인에 필요한 정보를 함께 적어주세요."],
    ],
  },
  {
    id: "sharing",
    title: "공유 및 양도",
    description: "물건을 함께 사용하거나 다른 사용자에게 양도하는 방법입니다.",
    icon: UsersRound,
    items: [
      ["물건을 다른 사람과 공유할 수 있나요?", "현재 SafeTag에서는 물건을 다른 사용자와 공동 사용하도록 공유할 수 있습니다. 공유 요청에는 상대방의 SafeTag 계정 이메일이 사용됩니다."],
      ["공유 요청은 어떻게 처리하나요?", "공유 요청을 받은 사용자는 공유 요청 목록에서 요청을 확인하고 수락 또는 거절할 수 있습니다. 요청한 사용자는 처리되지 않은 요청을 취소할 수 있습니다."],
      ["공유 중인 물건은 어디에서 확인하나요?", "‘내 물건’ 화면에서 ‘공동 사용’으로 구분해 확인할 수 있습니다. 공동 사용 물품에는 현재 소유자 정보가 함께 표시됩니다."],
      ["공동 사용자를 제거할 수 있나요?", "물품의 공유 관리 기능에서 현재 공동 사용자를 제거할 수 있습니다. 실제 소유권이 변경되는 것은 아니며 공유 관계만 관리합니다."],
      ["물건을 다른 사람에게 양도할 수 있나요?", "네. SafeTag에는 물품 양도 요청 기능이 있습니다. 양도받을 사용자의 이메일을 입력해 요청하고, 상대방이 요청을 수락하거나 거절할 수 있습니다. 요청자는 처리되지 않은 양도 요청을 취소할 수 있습니다."],
      ["양도 요청의 상태를 확인할 수 있나요?", "‘공유 · 양도’ 화면에서 양도 요청의 상태를 확인할 수 있으며, 요청 상태는 대기, 수락, 거절 또는 취소로 관리됩니다."],
    ],
  },
  {
    id: "settings",
    title: "설정 및 계정 관리",
    description: "프로필, 이미지, 알림, 언어와 회원탈퇴를 관리하세요.",
    icon: Settings,
    items: [
      ["프로필 이름을 변경할 수 있나요?", "‘설정’의 프로필 영역에서 이름을 수정한 뒤 저장할 수 있습니다."],
      ["프로필 사진을 변경할 수 있나요?", "‘설정’의 프로필 영역에서 아바타를 변경할 수 있습니다. 현재 허용 형식은 JPG, JPEG, PNG, WEBP이며 최대 용량은 5MB입니다."],
      ["이메일 주소를 변경할 수 있나요?", "현재 SafeTag 설정 화면에서는 연결된 이메일 주소를 변경할 수 없습니다."],
      ["알림 설정을 변경할 수 있나요?", "설정의 알림 영역에서 이메일 알림, 푸시 알림, QR 스캔 알림을 각각 켜거나 끌 수 있습니다."],
      ["언어와 테마를 변경할 수 있나요?", "설정에서 한국어/English 언어를 선택할 수 있으며 라이트/다크 모드도 변경할 수 있습니다."],
      ["회원탈퇴는 어떻게 하나요?", "로그인 후 ‘설정’에서 계정 삭제 기능을 이용하세요. 탈퇴 확인 단계에서 ‘탈퇴하겠습니다’와 ‘이 내용을 충분히 숙지하였습니다’를 정확히 입력해야 계정 삭제를 진행할 수 있습니다."],
      ["회원탈퇴하면 데이터는 어떻게 되나요?", "회원탈퇴가 완료되면 SafeTag 계정과 해당 계정에 연결된 서비스 데이터가 정리되고 Auth 계정도 삭제됩니다. 다른 사용자의 데이터에 연결된 참조는 서비스 관계를 유지하기 위해 필요한 방식으로 처리됩니다. 법령에 따라 보존이 필요한 정보가 있다면 해당 법령에서 정한 기간 동안 보존될 수 있습니다."],
    ],
  },
  {
    id: "finder",
    title: "물건을 발견한 경우",
    description: "SafeTag QR이 붙은 물건을 주웠다면 이렇게 해보세요.",
    icon: ShieldCheck,
    items: [
      ["주운 물건에 SafeTag QR이 붙어 있어요.", "QR 코드를 스캔해 공개된 물품 정보를 확인하세요. 소유자의 이메일이나 이름이 QR 화면에 직접 공개되지 않더라도 ‘주인에게 연락하기’를 통해 메시지를 보낼 수 있습니다."],
      ["메시지를 보내려면 회원가입해야 하나요?", "아니요. 현재 QR 스캔 후 물품 소유자에게 메시지를 보내는 기능은 비회원도 이용할 수 있습니다."],
      ["위치정보 제공을 요청받았어요.", "QR 스캔 화면에서 위치정보 제공을 허용하면 현재 위치가 스캔 위치로 저장될 수 있습니다. 위치정보 제공은 선택 사항이며 허용하지 않아도 QR 스캔과 메시지 기능을 계속 이용할 수 있습니다."],
      ["물건은 어떻게 반환하나요?", "메시지를 통해 소유자와 안전한 반환 방법과 장소를 협의하세요. SafeTag는 물품 반환 자체를 직접 보장하거나 중개하지 않습니다. 개인정보나 금융정보를 불필요하게 공유하지 말고 안전한 장소에서 만나세요."],
    ],
  },
  {
    id: "troubleshooting",
    title: "문제 해결",
    description: "화면, 등록, QR, 메시지, 인증 문제를 빠르게 확인하세요.",
    icon: AlertCircle,
    items: [
      ["화면이 하얗게 나오거나 페이지가 로딩되지 않아요.", "페이지를 새로고침하고 인터넷 연결 상태를 확인해주세요. 문제가 계속되면 다른 브라우저에서 다시 시도해보세요.\n\n특정 페이지에서만 문제가 발생한다면 문의할 때 해당 페이지 주소와 오류 상황을 함께 알려주세요."],
      ["로그인 후 대시보드로 이동하지 않아요.", "로그인 상태가 정상적으로 복구되지 않았을 수 있습니다. 페이지를 새로고침한 뒤 다시 로그인해보세요. 이메일 회원가입 직후라면 이메일 인증과 회원가입 완료 과정이 끝났는지도 확인해주세요."],
      ["물건 등록이 안 돼요.", "현재 등록한 물건 수가 5개 한도에 도달했는지 확인해주세요. 한도에 도달했다면 기존 물건을 삭제한 뒤 다시 등록할 수 있습니다.\n\n이미지 업로드 문제라면 이미지 형식과 용량 제한도 확인해주세요."],
      ["이미지가 업로드되지 않아요.", "현재 프로필 사진은 JPG, JPEG, PNG, WEBP 형식과 최대 5MB 제한이 적용됩니다. 물품 이미지의 경우 업로드 중인 파일의 형식과 용량을 확인한 뒤 다시 시도해주세요."],
      ["QR 스캔 페이지가 보이지 않아요.", "QR 코드가 훼손되었거나 잘못된 경우, 또는 QR 코드가 비활성화되거나 더 이상 유효하지 않은 경우 스캔 페이지를 이용할 수 없습니다. QR 코드가 정확한지 다시 확인해주세요."],
      ["메시지가 보이지 않아요.", "로그인한 물품 소유자라면 ‘메시지’ 화면을 확인하고 페이지를 새로고침해보세요. 특정 대화만 문제가 있다면 문의할 때 해당 상황과 발생한 오류 메시지를 알려주세요."],
      ["이메일 인증 메일이나 비밀번호 재설정 메일이 오지 않아요.", "입력한 이메일 주소를 다시 확인하고 스팸함을 확인해주세요. 인증 메일은 인증 화면의 ‘인증 메일 다시 보내기’로 재전송할 수 있습니다. 비밀번호 재설정은 로그인 화면의 ‘비밀번호를 잊으셨나요?’에서 다시 요청할 수 있습니다."],
      ["모바일에서 화면이 이상하게 보여요.", "브라우저를 최신 상태로 유지하고 페이지를 새로고침해주세요. 문제가 반복된다면 기기 종류, 브라우저, 문제가 발생한 페이지와 화면 캡처를 함께 문의해주세요."],
    ],
  },
] as const

const quickLinks = [
  { label: "물건 등록", category: "items", icon: Package },
  { label: "QR 코드", category: "qr", icon: QrCode },
  { label: "메시지", category: "messages", icon: MessageCircle },
  { label: "공유 · 양도", category: "sharing", icon: UsersRound },
  { label: "로그인 문제", category: "account", icon: UserRound },
  { label: "문제 해결", category: "troubleshooting", icon: AlertCircle },
]

export default function HelpPage() {
  const [query, setQuery] = useState("")

  useEffect(() => {
    const previousScrollRestoration = window.history.scrollRestoration
    window.history.scrollRestoration = "manual"
    window.scrollTo(0, 0)
    const frame = requestAnimationFrame(() => window.scrollTo(0, 0))

    return () => {
      cancelAnimationFrame(frame)
      window.history.scrollRestoration = previousScrollRestoration
    }
  }, [])

  const normalizedQuery = query.trim().toLowerCase()
  const filteredCategories = useMemo(() => categories.map((category) => ({
    ...category,
    items: category.items.filter(([question, answer]) => `${question} ${answer} ${category.title} ${category.description}`.toLowerCase().includes(normalizedQuery)),
  })).filter((category) => category.items.length > 0), [normalizedQuery])

  const scrollToCategory = (id: string) => {
    setQuery("")
    requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" }))
  }

  return (
    <div className="public-shell min-h-screen bg-background">
      <header className="border-b border-border/60 bg-background/80 backdrop-blur-xl">
        <div className="container mx-auto flex h-16 max-w-4xl items-center px-4 md:px-6">
          <Link href="/landing" className="flex items-center gap-2.5" aria-label="SafeTag 홈으로 이동"><SafeTagLogo className="h-9 w-9 rounded-2xl bg-background p-1 shadow-sm" /><span className="text-xl font-bold tracking-tight">SafeTag</span></Link>
        </div>
      </header>

      <main className="container mx-auto max-w-4xl px-4 py-10 md:px-6 md:py-14">
        <div className="mb-8 space-y-3 text-center md:mb-10">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary"><HelpCircle className="h-6 w-6" /></div>
          <h1 className="text-3xl font-extrabold tracking-tight md:text-4xl">도움말 및 지원</h1>
          <p className="mx-auto max-w-2xl text-sm leading-relaxed text-muted-foreground md:text-base">SafeTag를 이용하면서 궁금한 점이나 문제가 있나요?<br />원하는 항목을 선택하거나 검색해서 해결 방법을 확인해보세요.</p>
        </div>

        <div className="relative mx-auto mb-7 max-w-2xl">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="로그인, QR, 물건 등록, 메시지, 회원탈퇴..." aria-label="도움말 검색" className="h-12 rounded-2xl pl-11 pr-4" />
        </div>

        {!query.trim() && (
          <section className="mb-9" aria-labelledby="quick-help-title">
            <div className="mb-3 flex items-center justify-between gap-3"><h2 id="quick-help-title" className="text-base font-bold">빠른 도움말</h2><span className="text-xs text-muted-foreground">자주 찾는 항목</span></div>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
              {quickLinks.map(({ label, category, icon: Icon }) => (
                <button key={category} type="button" onClick={() => scrollToCategory(category)} className="flex min-h-16 items-center gap-3 rounded-2xl border border-border bg-card px-3.5 py-3 text-left text-sm font-medium transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-muted text-muted-foreground"><Icon className="h-4 w-4" /></span><span className="min-w-0 break-keep">{label}</span><ChevronRight className="ml-auto h-4 w-4 shrink-0 text-muted-foreground" />
                </button>
              ))}
            </div>
          </section>
        )}

        <div className="space-y-5">
          {filteredCategories.map((category) => {
            const Icon = category.icon
            return (
              <Card key={category.id} id={category.id} className="scroll-mt-20 overflow-hidden">
                <CardContent className="p-0">
                  <div className="flex items-start gap-3 border-b border-border/60 px-4 py-4 sm:px-5 md:px-6">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-muted text-muted-foreground"><Icon className="h-4 w-4" /></div>
                    <div className="min-w-0"><h2 className="text-base font-bold">{category.title}</h2><p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{category.description}</p></div>
                  </div>
                  <Accordion type="single" collapsible className="px-4 sm:px-5 md:px-6">
                    {category.items.map(([question, answer], index) => (
                      <AccordionItem key={question} value={`${category.id}-${index}`}>
                        <AccordionTrigger className="text-left text-sm font-semibold leading-6">{question}</AccordionTrigger>
                        <AccordionContent className="whitespace-pre-line text-sm leading-7 text-muted-foreground">{answer}</AccordionContent>
                      </AccordionItem>
                    ))}
                  </Accordion>
                </CardContent>
              </Card>
            )
          })}
          {filteredCategories.length === 0 && <Card><CardContent className="py-12 text-center"><p className="text-sm font-medium">검색 결과가 없습니다.</p><p className="mt-1 text-xs text-muted-foreground">다른 키워드로 검색하거나 아래 문의하기를 이용해주세요.</p></CardContent></Card>}
        </div>

        <Card className="mt-10 border-primary/20 bg-primary/5">
          <CardContent className="flex flex-col items-center gap-4 p-7 text-center md:p-9">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-background text-primary shadow-sm"><Mail className="h-5 w-5" /></div>
            <div className="space-y-1.5"><h2 className="text-lg font-bold">도움이 더 필요하신가요?</h2><p className="text-sm leading-6 text-muted-foreground">도움말에서 해결되지 않는 문제는 지원팀에 문의해주세요.</p></div>
            <div className="flex flex-col items-center gap-2 text-sm"><a href="mailto:support@safetag.kr" className="font-semibold text-primary hover:underline">support@safetag.kr</a><Button asChild><Link href="/contact">신고하기</Link></Button></div>
            <p className="max-w-xl text-xs leading-5 text-muted-foreground">문의할 때 문제가 발생한 페이지, 사용 중인 기기와 브라우저, 발생한 시간, 오류 메시지를 함께 보내주시면 확인에 도움이 됩니다. 비밀번호, 인증코드, 금융정보 등 민감한 정보는 보내지 마세요.</p>
          </CardContent>
        </Card>

        <div className="mt-8 flex flex-wrap justify-center gap-x-5 gap-y-2 text-sm text-muted-foreground">
          <Link href="/terms" className="transition-colors hover:text-foreground">이용약관</Link>
          <Link href="/privacy" className="transition-colors hover:text-foreground">개인정보 처리방침</Link>
          <Link href="/contact" className="transition-colors hover:text-foreground">신고하기</Link>
        </div>
      </main>
    </div>
  )
}
