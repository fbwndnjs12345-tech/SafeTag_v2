
import { useState, useEffect } from "react"
import { Link } from "wouter"
import { motion } from "framer-motion"
import {
  Shield, QrCode, Smartphone, Package, Tag, ArrowRight,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { ThemeToggle } from "@/components/layout/theme-toggle"
import {
  Accordion, AccordionContent, AccordionItem, AccordionTrigger,
} from "@/components/ui/accordion"
import { HeroQrCard } from "@/components/features/hero-qr-card"

const navLinks = [
  { id: "features", label: "기능" },
  { id: "how-it-works", label: "이용방법" },
  { id: "faq", label: "FAQ" },
]

const features = [
  {
    icon: Shield,
    title: "개인정보 보호",
    description: "전화번호나 이메일을\n직접 공개하지 않아도 됩니다.",
    color: "text-primary",
    bg: "bg-primary/10",
  },
  {
    icon: QrCode,
    title: "빠른 연결",
    description: "QR을 스캔하면\n주인에게 바로 알려드립니다.",
    color: "text-warning",
    bg: "bg-warning/10",
  },
  {
    icon: Smartphone,
    title: "앱 설치 없이",
    description: "습득자는 별도의 앱 설치 없이\n바로 이용할 수 있습니다.",
    color: "text-success",
    bg: "bg-success/10",
  },
  {
    icon: Package,
    title: "간편한 관리",
    description: "등록한 물건과 QR을\n한 곳에서 쉽게 관리할 수 있습니다.",
    color: "text-primary",
    bg: "bg-primary/10",
  },
]

const steps = [
  { number: "01", title: "물건 등록", description: "물건 정보를 입력하고\nQR을 생성합니다." },
  { number: "02", title: "QR 부착", description: "생성된 QR을\n물건에 붙여주세요." },
  { number: "03", title: "QR 스캔", description: "습득자가 QR을 스캔하면\n주인에게 안전하게 연결됩니다." },
  { number: "04", title: "다시 찾기", description: "익명으로 연락을 주고받고\n안전하게 물건을 돌려받습니다." },
]

const faqs = [
  {
    question: "개인정보가 공개되나요?",
    answer: "아니요. SafeTag는 개인정보를 직접 공개하지 않습니다.",
  },
  {
    question: "앱을 설치해야 하나요?",
    answer: "아니요. QR 코드만 스캔하면 바로 사용할 수 있습니다.",
  },
  {
    question: "무료인가요?",
    answer: "네. 기본적인 물건 등록, QR 생성, 분실물 연결 기능은 무료로 이용할 수 있습니다. 앞으로도 누구나 쉽게 사용할 수 있도록 무료 플랜을 제공합니다.",
  },
]

export default function LandingPage() {
  const [activeSection, setActiveSection] = useState("")

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) setActiveSection(entry.target.id)
        })
      },
      { rootMargin: "-40% 0px -55% 0px" }
    )
    navLinks.forEach((link) => {
      const el = document.getElementById(link.id)
      if (el) observer.observe(el)
    })
    return () => observer.disconnect()
  }, [])

  const scrollTo = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth" })
  }

  return (
    <div className="min-h-screen bg-background">
      {/* ── Header ─────────────────────────────────────────── */}
      <header className="fixed top-0 left-0 right-0 z-50 bg-background/80 backdrop-blur-xl border-b border-border/60">
        <div className="container mx-auto flex h-16 items-center justify-between px-4 md:px-6 max-w-6xl">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-2xl bg-primary">
              <Tag className="h-5 w-5 text-white" />
            </div>
            <span className="text-xl font-bold tracking-tight">SafeTag</span>
          </div>

          <nav className="hidden md:flex items-center gap-1">
            {navLinks.map((link) => (
              <button
                key={link.id}
                onClick={() => scrollTo(link.id)}
                className={`px-4 py-2 text-sm font-medium rounded-xl transition-colors ${
                  activeSection === link.id
                    ? "text-primary bg-primary/8"
                    : "text-muted-foreground hover:text-foreground hover:bg-accent"
                }`}
              >
                {link.label}
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Link href="/login">
              <Button variant="ghost" size="sm" className="hidden sm:inline-flex text-muted-foreground hover:text-foreground">로그인</Button>
            </Link>
            <Link href="/login">
              <Button size="sm" className="gap-1.5 font-semibold">무료로 시작하기</Button>
            </Link>
          </div>
        </div>
      </header>
      {/* ── Hero ───────────────────────────────────────────── */}
      <section className="relative pt-32 pb-24 md:pt-40 md:pb-36 overflow-hidden">
        <div className="container mx-auto px-4 md:px-6 max-w-6xl">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-16 lg:gap-12 items-center">
            {/* Left: text */}
            <div className="space-y-8 hero-text">
              <div className="inline-flex items-center gap-2 rounded-full bg-secondary px-4 py-1.5 text-sm font-medium border border-border">
                <span className="h-2 w-2 rounded-full bg-success animate-pulse inline-block" />
                무료로 시작하세요
              </div>

              <h1 className="text-4xl md:text-5xl lg:text-[3.5rem] font-bold leading-[1.15] tracking-tight text-foreground">
                잃어버린 물건,
                <br />
                다시 찾을 수 있게.
              </h1>

              <p className="text-[1.0625rem] text-muted-foreground leading-relaxed max-w-md">
                SafeTag는 QR 코드 하나로
                <br />
                분실물의 주인과 습득자를 안전하게 연결합니다.
                <br className="hidden sm:block" />
                <span className="text-foreground/60 text-sm mt-2 block">
                  개인정보는 보호하고, 앱 설치 없이 바로 연락할 수 있습니다.
                </span>
              </p>

              <div className="flex flex-col sm:flex-row gap-3 pt-2">
                <Link href="/login">
                  <Button
                    size="lg"
                    className="w-full sm:w-auto gap-2 text-[0.9375rem] px-8 h-[3.25rem] font-semibold"
                  >
                    무료로 시작하기
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </Link>
                <Button
                  variant="outline"
                  size="lg"
                  className="w-full sm:w-auto text-[0.9375rem] px-8 h-[3.25rem] font-semibold border-border"
                  onClick={() => scrollTo("features")}
                >
                  서비스 둘러보기
                </Button>
              </div>

              {/* Trust signals */}
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-2 text-xs text-muted-foreground">
                <span className="flex items-center gap-1.5"><span className="text-success">✓</span> 개인정보 보호</span>
                <span className="flex items-center gap-1.5"><span className="text-success">✓</span> 앱 설치 불필요</span>
                <span className="flex items-center gap-1.5"><span className="text-success">✓</span> 무료 사용</span>
              </div>
            </div>

            {/* Right: QR card */}
            <div className="relative h-[420px] lg:h-[500px] hidden sm:block">
              <HeroQrCard />
            </div>
          </div>
        </div>
      </section>
      {/* ── Features ───────────────────────────────────────── */}
      <section id="features" className="py-24 md:py-32 bg-muted/40">
        <div className="container mx-auto px-4 md:px-6 max-w-6xl">
          <div className="text-center max-w-2xl mx-auto mb-16 space-y-4">
            <h2 className="text-3xl md:text-4xl font-bold tracking-tight">왜 SafeTag일까요?</h2>
            <p className="text-muted-foreground text-lg leading-relaxed">
              분실물을 더 쉽고 안전하게<br />
              주인에게 돌려줄 수 있도록<br />
              필요한 기능만 담았습니다.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            {features.map((feature, i) => {
              const Icon = feature.icon
              return (
                <motion.div
                  key={feature.title}
                  whileHover={{ y: -4, transition: { duration: 0.2 } }}
                  className="group rounded-3xl border border-border bg-card p-8 shadow-soft hover:shadow-soft-lg transition-shadow cursor-default"
                >
                  <div className={`inline-flex h-14 w-14 items-center justify-center rounded-2xl mb-6 ${feature.bg}`}>
                    <Icon className={`h-7 w-7 ${feature.color}`} />
                  </div>
                  <h3 className="text-xl font-bold mb-3 tracking-tight">{feature.title}</h3>
                  <p className="text-muted-foreground whitespace-pre-line text-[0.9375rem] text-left">
                    {feature.description}
                  </p>
                </motion.div>
              )
            })}
          </div>
        </div>
      </section>
      {/* ── How It Works ───────────────────────────────────── */}
      <section id="how-it-works" className="py-24 md:py-32">
        <div className="container mx-auto px-4 md:px-6 max-w-6xl">
          <div className="text-center max-w-2xl mx-auto mb-16 space-y-4">
            <h2 className="text-3xl md:text-4xl font-bold tracking-tight">사용 방법은 간단합니다.</h2>
          </div>

          <div className="relative">
            {/* Connecting line desktop */}
            <div className="hidden lg:block absolute top-[3.25rem] left-[12.5%] right-[12.5%] h-px bg-border" />

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 lg:gap-4">
              {steps.map((step, i) => (
                <motion.div
                  key={step.number}
                  whileHover={{ y: -4, transition: { duration: 0.2 } }}
                  className="flex flex-col items-center text-center space-y-4"
                >
                  <div className="relative z-10 flex h-[6.5rem] w-[6.5rem] flex-col items-center justify-center rounded-3xl bg-card border border-border shadow-soft">
                    <span className="text-[0.6875rem] font-bold text-muted-foreground tracking-widest uppercase mb-0.5">STEP</span>
                    <span className="text-3xl font-black text-primary">{step.number}</span>
                  </div>
                  <div className="space-y-2">
                    <h3 className="text-lg font-bold tracking-tight">{step.title}</h3>
                    <p className="text-sm text-muted-foreground leading-relaxed whitespace-pre-line">
                      {step.description}
                    </p>
                  </div>
                </motion.div>
              ))}
            </div>
          </div>
        </div>
      </section>
      {/* ── FAQ ────────────────────────────────────────────── */}
      <section id="faq" className="py-24 md:py-32 bg-muted/40">
        <div className="container mx-auto px-4 md:px-6 max-w-2xl">
          <div className="text-center mb-14 space-y-4">
            <h2 className="text-3xl md:text-4xl font-bold tracking-tight">자주 묻는 질문</h2>
          </div>

          <div className="rounded-3xl border border-border bg-card shadow-soft px-6 overflow-hidden">
            <Accordion type="single" collapsible className="w-full">
              {faqs.map((faq, i) => (
                <AccordionItem key={i} value={`faq-${i}`} className={i === faqs.length - 1 ? "border-0" : ""}>
                  <AccordionTrigger className="text-base font-semibold">{faq.question}</AccordionTrigger>
                  <AccordionContent>{faq.answer}</AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </div>
        </div>
      </section>
      {/* ── CTA ────────────────────────────────────────────── */}
      <section className="py-24 md:py-32">
        <div className="container mx-auto px-4 md:px-6 max-w-6xl">
          <motion.div
            whileHover={{ y: -2, transition: { duration: 0.2 } }}
            className="rounded-[2.5rem] bg-primary p-12 md:p-20 text-center text-white space-y-6 shadow-soft-xl relative overflow-hidden"
          >
            {/* Decorative orbs */}
            <div className="absolute -top-24 -right-24 w-80 h-80 rounded-full bg-white/5 blur-3xl pointer-events-none" />
            <div className="absolute -bottom-20 -left-20 w-64 h-64 rounded-full bg-white/5 blur-3xl pointer-events-none" />

            <div className="relative z-10 space-y-5">
              <h2 className="text-3xl md:text-[2.25rem] font-bold tracking-tight">지금 바로 시작해보세요.</h2>
              <p className="text-white/75 text-lg leading-relaxed">
                첫 번째 물건을 등록하는 데<br />
                1분이면 충분합니다.
              </p>
              <Link href="/login">
                <Button
                  size="lg"
                  className="bg-white text-primary hover:bg-white/92 font-semibold text-[0.9375rem] px-10 h-[3.25rem] mt-2 gap-2 shadow-soft-lg"
                >
                  무료로 시작하기
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
            </div>
          </motion.div>
        </div>
      </section>
      {/* ── Footer ─────────────────────────────────────────── */}
      <footer className="border-t border-border/60 py-10">
        <div className="container mx-auto px-4 md:px-6 max-w-6xl flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-primary">
              <Tag className="h-4 w-4 text-white" />
            </div>
            <span className="text-base font-bold">SafeTag</span>
          </div>
          <p className="text-sm text-muted-foreground text-center">© 2026 SafeTag. 소중한 물건을 안전하게 지켜드립니다.</p>
          <div className="flex items-center gap-5 text-sm text-muted-foreground">
            <a href="#" className="hover:text-foreground transition-colors">개인정보처리방침</a>
            <a href="#" className="hover:text-foreground transition-colors">이용약관</a>
          </div>
        </div>
      </footer>
    </div>
  );
}
