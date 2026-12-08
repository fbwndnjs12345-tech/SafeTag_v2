import { useEffect, useMemo, useState } from "react"
import { Link, useLocation } from "wouter"
import { ArrowLeft } from "lucide-react"
import { SafeTagLogo } from "@/components/ui/safetag-logo"
import { supabase } from "@/lib/supabase"
import { useLanguage } from "@/lib/language"
import { termsDocumentEn, privacyDocumentEn } from "./legal-documents-en"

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
type LegalVersionRow = { title: string; description: string; content: string; version: string; effective_date: string; archived_at: string }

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
    // Drop only the trailing separator introduced by the stored Markdown.
    // Keep intentional blank lines inside a section for readable legal text.
    content: section.content.at(-1) === "" ? section.content.slice(0, -1) : section.content,
  }))
}

function sectionSummary(section: LegalSection, language: "ko" | "en") {
  const first = section.content.find(line => line.trim() && !line.startsWith("### ") && !line.startsWith("|"))?.replace(/^[0-9]+[.][ ]*/, "").trim() || section.title
  const summary = first.length > 150 ? first.slice(0, 147) + "…" : first
  return language === "ko" ? "쉽게 설명하면 · " + summary : "In plain language · " + summary
}

function formatDate(value: string) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return new Intl.DateTimeFormat("ko-KR", { year: "numeric", month: "long", day: "numeric" }).format(date)
}

function withScanLocationSection(legalDocument: LegalDocument, language: "ko" | "en"): LegalDocument {
  const isPrivacy = legalDocument.title.toLowerCase().includes("privacy") || legalDocument.title.includes("개인정보")
  if (!isPrivacy) return legalDocument
  if (legalDocument.sections.some(item => item.title.includes("QR 스캔 위치정보") || item.title.toLowerCase().includes("qr scan location"))) return legalDocument
  const locationSection: LegalSection = language === "en"
    ? isPrivacy
      ? section("qr-scan-location", "Processing QR Scan Location Information", [
          "Location sharing is optional. Only after the user selects the one-time location-sharing action and grants browser permission may SafeTag process the location available at that scan.",
          "Categories: latitude, longitude, and, where necessary, location accuracy and scan time.",
          "Purpose: to support lost-item returns and allow the item owner to review where a QR code was scanned.",
          "Location is sent once to support the return process; SafeTag does not continuously track the finder. QR scanning, item details and messaging remain available if location sharing is declined.",
          "Location data is retained only for the return-support purpose and deleted when that purpose is fulfilled. Where separate consent to retain location information is obtained, it is retained for no more than one year; statutory location-record confirmation data is kept only for the period required by law. Users may withdraw location permission in browser settings.",
        ])
      : section("qr-scan-location", "QR Scan Location Information", [
          "If a user permits location access during a QR scan, location information available at the time of the scan may be stored.",
          "Stored location information is used to support lost-item returns and allow the item owner to review where a QR code was scanned.",
          "QR scanning and basic SafeTag features remain available if location access is denied.",
          "Specific categories, retention, and deletion of location information are described in the Privacy Policy.",
        ])
    : isPrivacy
      ? section("qr-scan-location", "QR 스캔 위치정보 처리", [
          "QR 코드 스캔 과정에서 이용자가 브라우저의 위치정보 제공을 허용한 경우에 한하여 스캔 당시의 위치정보를 처리할 수 있습니다.",
          "처리 항목: 위도, 경도, 필요한 경우 위치 정확도 및 스캔 시간입니다.",
          "처리 목적: 분실물 반환을 지원하고 물품 소유자가 QR 코드가 스캔된 위치를 확인할 수 있도록 하기 위함입니다.",
          "이용자가 위치정보 제공을 거부하더라도 QR 스캔, 물품 정보 확인 및 기본적인 SafeTag 서비스 이용은 가능합니다.",
          "위치정보가 저장된 스캔 기록은 해당 물품의 스캔 기록으로 관리되며 기존 데이터 삭제 정책에 따라 삭제됩니다.",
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
  const [, setLocation] = useLocation()
  const [document, setDocument] = useState<LegalDocument | null>(null)
  const [currentDocument, setCurrentDocument] = useState<LegalDocument | null>(null)
  const [versions, setVersions] = useState<LegalVersionRow[]>([])
  const [selectedVersion, setSelectedVersion] = useState("current")
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  const { language } = useLanguage()
  const backHeader = <header style={{ height: "56px", padding: "0 20px", display: "flex", alignItems: "center", gap: 12, borderBottom: "1px solid var(--border)", backgroundColor: "var(--background)", boxSizing: "border-box" }}>
    <button type="button" onClick={() => setLocation("/settings")} aria-label="설정으로 돌아가기" style={{ width: 36, height: 36, display: "flex", alignItems: "center", justifyContent: "center", border: 0, borderRadius: 10, background: "transparent", color: "inherit", cursor: "pointer" }}><ArrowLeft size={20} /></button>
    <strong style={{ fontSize: 16, fontWeight: 750 }}>{documentType === "terms" ? "이용약관" : "개인정보처리방침"}</strong>
  </header>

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
      const current = {
        title: row.title,
        description: row.description,
        version: row.version,
        effectiveDate: formatDate(row.effective_date),
        updatedDate: formatDate(row.updated_at),
        sections: parseContent(row.content),
      }
      setDocument(current)
      setCurrentDocument(current)
      setSelectedVersion("current")
      const { data: history } = await supabase.from("legal_document_versions").select("title,description,content,version,effective_date,archived_at").eq("document_type", documentType).order("effective_date", { ascending: false })
      if (mounted) setVersions((history || []) as LegalVersionRow[])
      setLoading(false)
    }
    void load()
    return () => { mounted = false }
  }, [documentType])

  const renderedDocument = useMemo(() => language === "en" ? withScanLocationSection(documentType === "terms" ? termsDocumentEn : privacyDocumentEn, "en") : document ? withScanLocationSection(document, "ko") : null, [document, documentType, language])
  const chooseVersion = (value: string) => {
    setSelectedVersion(value)
    if (value === "current") { setDocument(currentDocument); return }
    const previous = versions.find(entry => entry.version === value)
    if (!previous) return
    setDocument({ title: previous.title, description: previous.description, version: previous.version, effectiveDate: formatDate(previous.effective_date), updatedDate: formatDate(previous.archived_at), sections: parseContent(previous.content) })
  }

  useEffect(() => {
    const previous = window.document.documentElement.style.scrollBehavior
    window.document.documentElement.style.scrollBehavior = "smooth"
    return () => { window.document.documentElement.style.scrollBehavior = previous }
  }, [])

  useEffect(() => {
    if (renderedDocument) window.document.title = renderedDocument.title
    window.scrollTo({ top: 0, left: 0, behavior: "auto" })
  }, [renderedDocument])

  if (loading) return <div className="public-shell min-h-screen bg-background">{backHeader}<div className="container mx-auto max-w-5xl px-4 py-24 text-center text-sm text-muted-foreground">문서를 불러오는 중...</div></div>
  if ((error && language === "ko") || !renderedDocument) return <div className="min-h-screen bg-background">{backHeader}<div className="container mx-auto max-w-5xl px-4 py-24 text-center"><p className="text-base font-semibold">문서를 불러오지 못했습니다.</p><p className="mt-2 text-sm text-muted-foreground">잠시 후 다시 시도해주세요.</p></div></div>

  return (
    <div className="min-h-screen bg-background">
      {backHeader}
      <main className="container mx-auto max-w-6xl px-4 py-7 md:px-6 md:py-10"><div className="space-y-6">
        <section className="space-y-5"><div className="space-y-3"><p className="text-sm font-semibold text-primary">SafeTag</p><h1 className="break-words text-3xl font-bold tracking-tight md:text-4xl">{renderedDocument.title}</h1><p className="max-w-2xl break-words text-base leading-7 text-muted-foreground">{renderedDocument.description}</p></div><div className="grid gap-3 rounded-2xl border border-border bg-card p-4 sm:grid-cols-4"><div><label htmlFor="legal-version" className="text-xs text-muted-foreground">문서 버전 선택</label><select id="legal-version" value={language === "en" ? "current" : selectedVersion} disabled={language === "en"} onChange={event => chooseVersion(event.target.value)} className="mt-1 block h-10 w-full rounded-lg border border-border bg-background px-2 text-sm font-semibold"><option value="current">현재 시행본 · {currentDocument?.version || renderedDocument.version}</option>{versions.map(version => <option key={version.version} value={version.version}>{version.version} · {formatDate(version.effective_date)}</option>)}</select></div><div><p className="text-xs text-muted-foreground">표시 버전</p><p className="mt-1 font-semibold">{renderedDocument.version}</p></div><div><p className="text-xs text-muted-foreground">시행일</p><p className="mt-1 font-semibold">{renderedDocument.effectiveDate}</p></div><div><p className="text-xs text-muted-foreground">최종 업데이트</p><p className="mt-1 font-semibold">{renderedDocument.updatedDate}</p></div></div></section>
        <div className="grid gap-6 lg:grid-cols-[250px_minmax(0,1fr)]"><aside className="h-fit rounded-2xl border border-border bg-muted/40 p-4 md:p-5 lg:sticky lg:top-5"><nav aria-label="목차" className="max-h-[65vh] overflow-y-auto scroll-smooth"><h2 className="mb-4 text-lg font-bold">목차</h2><ol className="grid gap-x-8 gap-y-2 text-sm text-muted-foreground md:grid-cols-2">{renderedDocument.sections.map((s, i) => <li key={s.id}><a href={`#${s.id}`} className="break-words transition-colors hover:text-foreground">{i + 1}. {s.title}</a></li>)}</ol></nav></aside>
        <article className="min-w-0 overflow-hidden rounded-2xl border border-border bg-card p-4 md:p-7">{renderedDocument.sections.map((s) => <section id={s.id} key={s.id} className="scroll-mt-6 [&+section]:mt-8"><h2 className="break-words text-xl font-bold tracking-tight md:text-2xl">{s.title}</h2><div className="mt-3 rounded-xl border border-[#DCEBFF] bg-[#F4F8FF] px-4 py-3 text-sm leading-6 text-[#344054]"><strong className="mr-1 text-[#1769E8]">핵심 요약</strong>{sectionSummary(s, language)}</div><div className="mt-3 space-y-3 break-words text-[0.9375rem] leading-7 text-foreground/90 md:text-base">{s.content.map((line, i) => { if (!line) return <div key={i} className="h-1" />; if (line.startsWith("### ")) return <h3 key={i} className="break-words pt-2 text-base font-semibold md:text-lg">{line.slice(4)}</h3>; if (line.startsWith("- ")) return <li key={i} className="ml-5 list-disc break-words pl-1"><InlineText text={line.slice(2)} /></li>; if (/^\d+\. /.test(line)) return <li key={i} className="ml-5 list-decimal break-words pl-1"><InlineText text={line.replace(/^\d+\. /, "")} /></li>; if (line.startsWith("|")) { if (line.includes("---")) return null; const cells = line.split("|").slice(1, -1); return <div key={i} className="grid grid-cols-2 gap-2 rounded-xl border border-border bg-muted/30 p-3 text-xs leading-5 md:grid-cols-4">{cells.map((cell, cellIndex) => <div key={cellIndex} className="break-words"><span className="font-semibold text-foreground">{cell.trim()}</span></div>)}</div>; } return <p key={i}><InlineText text={line} /></p> })}</div></section>)}</article></div>
      </div></main>
      <footer className="border-t border-border/60 py-10"><div className="container mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 md:flex-row md:px-6"><div className="flex items-center gap-2.5"><SafeTagLogo className="h-8 w-8 rounded-xl bg-background p-1 shadow-sm" /><span className="text-base font-bold">SafeTag</span></div><p className="text-center text-sm text-muted-foreground">© 2026 SafeTag. 소중한 물건을 안전하게 지켜드립니다.</p><div className="flex items-center gap-5 text-sm text-muted-foreground"><a href="/privacy" target="_blank" rel="noopener noreferrer" className="transition-colors hover:text-foreground">개인정보 처리방침</a><a href="/terms" target="_blank" rel="noopener noreferrer" className="transition-colors hover:text-foreground">이용약관</a></div></div></footer>
    </div>
  )
}

export function section(id: string, title: string, content: string[]): LegalSection { return { id, title, content } }
