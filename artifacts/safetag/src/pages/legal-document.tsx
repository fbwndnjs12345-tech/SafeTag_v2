import { useEffect, useMemo, useState } from "react"
import { Link, useLocation } from "wouter"
import { ArrowLeft, ChevronRight, FileText, ShieldCheck } from "lucide-react"
import { SafeTagLogo } from "@/components/ui/safetag-logo"
import { useLanguage } from "@/lib/language"
import { termsDocument, privacyDocument, type LegalDocument, type LegalSection } from "./legal-documents"
import { termsDocumentEn, privacyDocumentEn } from "./legal-documents-en"

function formatSectionText(line: string) {
  return line
}

export function LegalDocumentPage({ documentType }: { documentType: "terms" | "privacy" }) {
  const [, setLocation] = useLocation()
  const { language } = useLanguage()
  const document = useMemo<LegalDocument>(() => {
    if (language === "en") return documentType === "terms" ? termsDocumentEn : privacyDocumentEn
    return documentType === "terms" ? termsDocument : privacyDocument
  }, [documentType, language])
  const [activeSection, setActiveSection] = useState(document.sections[0]?.id ?? "")

  useEffect(() => {
    window.document.title = document.title
    window.scrollTo({ top: 0, left: 0, behavior: "auto" })
    setActiveSection(document.sections[0]?.id ?? "")
  }, [document])

  useEffect(() => {
    const targets = document.sections
      .map((section) => window.document.getElementById(section.id))
      .filter((element): element is HTMLElement => element instanceof HTMLElement)
    if (!targets.length) return

    const observer = new IntersectionObserver((entries) => {
      const visible = entries
        .filter((entry) => entry.isIntersecting)
        .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)
      if (visible[0]?.target.id) setActiveSection(visible[0].target.id)
    }, { rootMargin: "-18% 0px -68% 0px", threshold: [0, 0.1, 0.5] })

    targets.forEach((target) => observer.observe(target))
    return () => observer.disconnect()
  }, [document])

  const goToSection = (section: LegalSection) => {
    setActiveSection(section.id)
    window.document.getElementById(section.id)?.scrollIntoView({ behavior: "smooth", block: "start" })
  }

  const nav = (compact = false) => (
    <nav aria-label="문서 목차" className={compact ? "flex gap-2 overflow-x-auto pb-2 [scrollbar-width:thin]" : "space-y-1"}>
      {document.sections.map((section, index) => (
        <button key={section.id} type="button" onClick={() => goToSection(section)}
          className={compact
            ? "shrink-0 rounded-full border px-3 py-2 text-xs font-medium transition-colors " + (activeSection === section.id ? "border-[#3182F6] bg-[#EAF2FF] text-[#2463C7]" : "border-border bg-card text-muted-foreground hover:border-primary/40 hover:text-foreground")
            : "flex w-full items-start gap-2 rounded-xl px-3 py-2.5 text-left text-sm transition-colors hover:bg-muted " + (activeSection === section.id ? "bg-primary/10 font-semibold text-primary" : "text-muted-foreground")}>
          {!compact && <span className="mt-0.5 text-xs tabular-nums opacity-60">{String(index + 1).padStart(2, "0")}</span>}
          <span className={compact ? "whitespace-nowrap" : "leading-5"}>{section.title}</span>
          {compact && <ChevronRight className="h-3.5 w-3.5" />}
        </button>
      ))}
    </nav>
  )

  return (
    <div className="min-h-screen bg-[#F7F8FA] text-[#191F28]">
      <header className="sticky top-0 z-30 border-b border-[#E5E8EB] bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-7xl items-center gap-3 px-4 md:px-8">
          <button type="button" onClick={() => setLocation("/settings")} aria-label="설정으로 돌아가기" className="flex h-9 w-9 items-center justify-center rounded-full text-[#4E5968] hover:bg-[#F2F4F6]"><ArrowLeft className="h-5 w-5" /></button>
          <SafeTagLogo className="h-7 w-7 rounded-lg" />
          <span className="text-sm font-bold">SafeTag</span>
          <span className="text-sm text-[#8B95A1]">/</span>
          <span className="truncate text-sm font-semibold">{documentType === "terms" ? "이용약관" : "개인정보처리방침"}</span>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 pb-20 pt-8 md:px-8 md:pt-12">
        <div className="mx-auto max-w-4xl">
          <div className="mb-7 space-y-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#3182F6]"><FileText className="h-4 w-4" /> SAFE TAG LEGAL</div>
            <h1 className="text-3xl font-bold tracking-tight md:text-[40px]">{document.title}</h1>
            <p className="max-w-2xl text-base leading-7 text-[#6B7684]">{document.description}</p>
            <div className="flex flex-wrap gap-2">
              <span className="rounded-full bg-[#EAF2FF] px-3 py-1.5 text-xs font-semibold text-[#2463C7]">시행일 {document.effectiveDate}</span>
              <span className="rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-[#4E5968] ring-1 ring-[#E5E8EB]">공고일 {document.updatedDate}</span>
              <span className="rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-[#4E5968] ring-1 ring-[#E5E8EB]">버전 {document.version}</span>
            </div>
          </div>

          <section className="mb-8 rounded-3xl border border-[#DCE8FA] bg-white p-5 shadow-[0_4px_20px_rgba(25,31,40,0.03)] md:p-7" aria-labelledby="legal-summary">
            <div className="mb-4 flex items-center gap-2"><span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#EAF2FF] text-[#3182F6]"><ShieldCheck className="h-4 w-4" /></span><h2 id="legal-summary" className="text-lg font-bold">한눈에 보는 핵심 요약</h2></div>
            <ul className="grid gap-3 sm:grid-cols-2">
              {(documentType === "terms"
                ? ["무료 회원은 물품 3개까지 등록할 수 있습니다.","QR 스캔 후 전화번호·이메일을 공개하지 않고 메시지를 주고받습니다.","GPS 위치 공유는 선택이며, 허용한 스캔 시점에만 처리합니다.","실물 키링·스티커는 법정 청약철회 및 환불 기준을 따릅니다."]
                : ["계정·물품·스캔·메시지 정보는 서비스 제공에 필요한 범위에서 처리합니다.","GPS는 습득자가 브라우저에서 허용한 경우에만 처리합니다.","회원의 이메일·전화번호는 공개 QR 화면에 직접 표시하지 않습니다.","열람·삭제 요청과 개인정보 침해 상담 경로를 제공합니다."]).map((item) => <li key={item} className="flex gap-2.5 text-sm leading-6 text-[#4E5968]"><span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#3182F6]" />{item}</li>)}
            </ul>
          </section>

          <div className="mb-5 rounded-2xl border border-[#E5E8EB] bg-white p-3 md:hidden">
            <p className="mb-2 px-1 text-xs font-bold text-[#8B95A1]">조항 바로가기</p>
            {nav(true)}
          </div>

          <div className="grid gap-7 md:grid-cols-[240px_minmax(0,1fr)] md:items-start">
            <aside className="sticky top-20 hidden max-h-[calc(100vh-6rem)] overflow-y-auto rounded-2xl border border-[#E5E8EB] bg-white p-3 md:block">
              <p className="mb-3 px-3 pt-1 text-xs font-bold tracking-wide text-[#8B95A1]">CONTENTS</p>
              {nav(false)}
            </aside>

            <article className="min-w-0 overflow-hidden rounded-2xl border border-[#E5E8EB] bg-white p-6 shadow-[0_4px_20px_rgba(25,31,40,0.025)] md:p-10">
              {document.sections.map((section, index) => (
                <section id={section.id} key={section.id} className={"scroll-mt-24 py-7 first:pt-0 last:pb-0 " + (index < document.sections.length - 1 ? "border-b border-[#EEF0F2]" : "")}>
                  <div className="mb-4 flex items-start gap-3">
                    <span className="flex h-8 min-w-8 items-center justify-center rounded-lg bg-[#F2F4F6] px-2 text-xs font-bold tabular-nums text-[#6B7684]">{String(index + 1).padStart(2, "0")}</span>
                    <div className="min-w-0 flex-1">
                      <h2 className="break-words text-lg font-bold leading-7 md:text-xl">{section.title}</h2>
                      {section.summary && <p className="mt-1.5 text-sm leading-6 text-[#8B95A1]">{section.summary}</p>}
                    </div>
                  </div>
                  <div className="space-y-3 pl-0 text-[14px] leading-[1.85] text-[#4E5968] md:pl-11 md:text-[15px]">
                    {section.content.map((line, lineIndex) => <p key={lineIndex} className="break-words">{formatSectionText(line)}</p>)}
                  </div>
                </section>
              ))}
            </article>
          </div>

          <div className="mt-8 rounded-2xl bg-[#EEF1F4] p-5 text-sm leading-6 text-[#6B7684]">
            <p className="font-semibold text-[#4E5968]">법률 및 운영 정보 안내</p>
            <p className="mt-1">이 문서는 서비스 운영 현황을 바탕으로 작성된 이용자 안내입니다. 실제 판매자·사업자 정보, 개인정보 보호책임자 지정, 위치정보법상 신고·동의 요건, 수탁자 및 보유기간은 운영 실태와 일치하도록 출시 전에 최종 확인해야 합니다.</p>
            <p className="mt-2">문의: <a className="font-semibold text-[#3182F6] underline" href="mailto:support@safetag.kr">support@safetag.kr</a></p>
          </div>
        </div>
      </main>

      <footer className="border-t border-[#E5E8EB] bg-white py-8">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 text-xs text-[#8B95A1] md:flex-row md:px-8">
          <span>© 2026 SafeTag</span>
          <div className="flex gap-5"><Link href="/terms" className="hover:text-[#3182F6]">이용약관</Link><Link href="/privacy" className="hover:text-[#3182F6]">개인정보 처리방침</Link><a href="mailto:support@safetag.kr" className="hover:text-[#3182F6]">문의하기</a></div>
        </div>
      </footer>
    </div>
  )
}
