import { useEffect, useMemo, useState } from "react"
import { Link } from "wouter"
import { SafeTagLogo } from "@/components/ui/safetag-logo"
import { supabase } from "@/lib/supabase"

type LegalSection = { id: string; title: string; content: string[] }
export type LegalDocument = { title: string; description: string; version: string; effectiveDate: string; updatedDate: string; sections: LegalSection[] }

type LegalDocumentRow = {
  title: string
  description: string
  content: string
  version: string
  effective_date: string
  updated_at: string
}

function InlineText({ text }: { text: string }) {
  const email = "support@safetag.kr"
  if (text === email) return <a href={`mailto:${email}`} className="break-all text-primary underline underline-offset-2">{email}</a>
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g)
  return <>{parts.map((part, index) => {
    if (part.startsWith("**") && part.endsWith("**")) return <strong key={index}>{part.slice(2, -2)}</strong>
    if (part.startsWith("`") && part.endsWith("`")) return <code key={index} className="rounded bg-muted px-1.5 py-0.5 text-[0.9em]">{part.slice(1, -1)}</code>
    return <span key={index}>{part}</span>
  })}</>
}

function parseContent(content: string): LegalSection[] {
  const lines = content.replace(/\r\n/g, "\n").split("\n")
  const sections: LegalSection[] = []
  let current: LegalSection | null = null

  for (const line of lines) {
    if (line.startsWith("## ")) {
      current = { id: `section-${sections.length + 1}`, title: line.slice(3).trim(), content: [] }
      sections.push(current)
      continue
    }
    if (!current) continue
    current.content.push(line)
  }

  return sections.map((section) => ({
    ...section,
    content: section.content.slice(0, section.content.length).reduce<string[]>((result, line, index, source) => {
      if (index === source.length - 1 && line === "") return result
      result.push(line)
      return result
    }, []),
  }))
}

function formatDate(value: string) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return new Intl.DateTimeFormat("ko-KR", { year: "numeric", month: "long", day: "numeric" }).format(date)
}

function withScanLocationSection(legalDocument: LegalDocument): LegalDocument {
  const isPrivacy = legalDocument.title.includes("개인정보")
  const locationSection: LegalSection = isPrivacy
    ? section("qr-scan-location", "QR 스캔 위치정보 처리", [
        "QR 코드 스캔 과정에서 이용자가 브라우저의 위치정보 제공을 허용한 경우에 한하여 스캔 당시의 위치정보를 처리할 수 있습니다.",
        "처리 항목: 위도, 경도, 필요한 경우 위치 정확도 및 스캔 시간입니다.",
        "처리 목적: 분실물 반환을 지원하고 물품 소유자가 QR 코드가 스캔된 위치를 확인할 수 있도록 하기 위함입니다.",
        "이용자가 위치정보 제공을 거부하더라도 QR 스캔, 물품 정보 확인 및 기본적인 SafeTag 서비스 이용은 가능합니다. 위치정보를 제공하지 않은 스캔은 위치정보 없이 스캔 기록이 저장됩니다.",
        "위치정보가 저장된 스캔 기록은 해당 물품의 스캔 기록으로 관리되며, 물품 삭제 또는 계정 탈퇴 등 기존 데이터 삭제 정책에 따라 관련 스캔 기록과 함께 삭제됩니다.",
      ])
    : section("qr-scan-location", "QR 스캔 위치정보", [
        "QR 코드 스캔 과정에서 이용자가 위치정보 제공을 허용한 경우에 한하여 스캔 당시 위치정보가 저장될 수 있습니다.",
        "저장된 위치정보는 분실물 반환을 지원하고 물품 소유자가 QR 코드가 스캔된 위치를 확인할 수 있도록 하는 데 사용됩니다.",
        "이용자가 위치정보 제공을 거부하더라도 QR 스캔 및 기본적인 SafeTag 서비스 이용은 정상적으로 가능합니다.",
        "위치정보의 구체적인 처리 항목과 보유 및 삭제에 관한 사항은 개인정보 처리방침에서 안내합니다.",
      ])
  return { ...legalDocument, sections: [...legalDocument.sections, locationSection] }
}

export function LegalDocumentPage({ documentType }: { documentType: "terms" | "privacy" }) {
  const [document, setDocument] = useState<LegalDocument | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)

  useEffect(() => {
    let mounted = true
    const load = async () => {
      setLoading(true)
      setError(false)
      const { data, error: queryError } = await supabase
        .from("legal_documents")
        .select("title, description, content, version, effective_date, updated_at")
        .eq("document_type", documentType)
        .maybeSingle()

      if (!mounted) return
      if (queryError || !data) {
        setDocument(null)
        setError(true)
        setLoading(false)
        return
      }

      const row = data as LegalDocumentRow
      setDocument({
        title: row.title,
        description: row.description,
        version: row.version,
        effectiveDate: formatDate(row.effective_date),
        updatedDate: formatDate(row.updated_at),
        sections: parseContent(row.content),
      })
      setLoading(false)
    }
    void load()
    return () => { mounted = false }
  }, [documentType])

  const renderedDocument = useMemo(() => document ? withScanLocationSection(document) : null, [document])

  useEffect(() => {
    if (renderedDocument) window.document.title = renderedDocument.title
    window.scrollTo({ top: 0, left: 0, behavior: "auto" })
  }, [renderedDocument])

  if (loading) return <div className="public-shell min-h-screen bg-background"><div className="container mx-auto max-w-5xl px-4 py-24 text-center text-sm text-muted-foreground">문서를 불러오는 중...</div></div>
  if (error || !renderedDocument) return <div className="min-h-screen bg-background"><div className="container mx-auto max-w-5xl px-4 py-24 text-center"><p className="text-base font-semibold">문서를 불러오지 못했습니다.</p><p className="mt-2 text-sm text-muted-foreground">잠시 후 다시 시도해주세요.</p></div></div>

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border/60 bg-background/90 backdrop-blur-xl"><div className="container mx-auto flex h-16 items-center px-4 md:px-6 max-w-6xl"><Link href="/landing" className="flex items-center gap-2.5"><SafeTagLogo className="h-9 w-9 rounded-2xl bg-background p-1 shadow-sm" /><span className="text-xl font-bold tracking-tight">SafeTag</span></Link></div></header>
      <main className="container mx-auto max-w-5xl px-4 py-12 md:px-6 md:py-16"><div className="space-y-10">
        <section className="space-y-5"><div className="space-y-3"><p className="text-sm font-semibold text-primary">SafeTag</p><h1 className="break-words text-3xl font-bold tracking-tight md:text-4xl">{renderedDocument.title}</h1><p className="max-w-2xl break-words text-base leading-7 text-muted-foreground">{renderedDocument.description}</p></div><div className="grid gap-3 rounded-3xl border border-border bg-card p-5 shadow-soft sm:grid-cols-3"><div><p className="text-xs text-muted-foreground">버전</p><p className="mt-1 font-semibold">{renderedDocument.version}</p></div><div><p className="text-xs text-muted-foreground">시행일</p><p className="mt-1 font-semibold">{renderedDocument.effectiveDate}</p></div><div><p className="text-xs text-muted-foreground">최종 업데이트</p><p className="mt-1 font-semibold">{renderedDocument.updatedDate}</p></div></div></section>
        <nav aria-label="목차" className="rounded-3xl border border-border bg-muted/40 p-5 md:p-6"><h2 className="mb-4 text-lg font-bold">목차</h2><ol className="grid gap-x-8 gap-y-2 text-sm text-muted-foreground md:grid-cols-2">{renderedDocument.sections.map((s, i) => <li key={s.id}><a href={`#${s.id}`} className="break-words transition-colors hover:text-foreground">{i + 1}. {s.title}</a></li>)}</ol></nav>
        <article className="min-w-0 overflow-hidden rounded-3xl border border-border bg-card p-6 shadow-soft md:p-10">{renderedDocument.sections.map((s) => <section id={s.id} key={s.id} className="scroll-mt-8 [&+section]:mt-12"><h2 className="break-words text-xl font-bold tracking-tight md:text-2xl">{s.title}</h2><div className="mt-5 space-y-4 break-words text-[0.9375rem] leading-7 text-foreground/90 md:text-base">{s.content.map((line, i) => { if (!line) return <div key={i} className="h-1" />; if (line.startsWith("### ")) return <h3 key={i} className="break-words pt-2 text-base font-semibold md:text-lg">{line.slice(4)}</h3>; if (line.startsWith("- ")) return <li key={i} className="ml-5 list-disc break-words pl-1"><InlineText text={line.slice(2)} /></li>; if (/^\d+\. /.test(line)) return <li key={i} className="ml-5 list-decimal break-words pl-1"><InlineText text={line.replace(/^\d+\. /, "")} /></li>; if (line.startsWith("|")) return <p key={i} className="overflow-x-auto whitespace-pre-wrap rounded-xl bg-muted/50 p-3 text-sm font-mono">{line}</p>; return <p key={i}><InlineText text={line} /></p> })}</div></section>)}</article>
      </div></main>
      <footer className="border-t border-border/60 py-10"><div className="container mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 md:flex-row md:px-6"><div className="flex items-center gap-2.5"><SafeTagLogo className="h-8 w-8 rounded-xl bg-background p-1 shadow-sm" /><span className="text-base font-bold">SafeTag</span></div><p className="text-center text-sm text-muted-foreground">© 2026 SafeTag. 소중한 물건을 안전하게 지켜드립니다.</p><div className="flex items-center gap-5 text-sm text-muted-foreground"><a href="/privacy" target="_blank" rel="noopener noreferrer" className="transition-colors hover:text-foreground">개인정보 처리방침</a><a href="/terms" target="_blank" rel="noopener noreferrer" className="transition-colors hover:text-foreground">이용약관</a></div></div></footer>
    </div>
  )
}

export function section(id: string, title: string, content: string[]): LegalSection { return { id, title, content } }
