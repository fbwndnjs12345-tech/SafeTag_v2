import { useEffect, useMemo, useState, type CSSProperties } from "react"
import { Link, useLocation } from "wouter"
import { ArrowLeft, ArrowUp } from "lucide-react"
import { useTheme } from "next-themes"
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

const palette = {
  light: {
    page: "#F2F4F6",
    header: "#FFFFFF",
    card: "#FFFFFF",
    text: "#191F28",
    secondary: "#4E5968",
    muted: "#8B95A1",
    border: "#E5E8EB",
    segment: "#F2F4F6",
    segmentActive: "#FFFFFF",
    summary: "#F0F6FF",
    summaryText: "#263B5A",
    badge: "#E5E8EB",
    badgeText: "#4E5968",
    floating: "#FFFFFF",
    shadow: "0 5px 18px rgba(25, 31, 40, 0.14)",
  },
  dark: {
    page: "#111318",
    header: "#17191F",
    card: "#1C1C22",
    text: "#F4F4F6",
    secondary: "#B0B8C1",
    muted: "#858D98",
    border: "#30333B",
    segment: "#25252D",
    segmentActive: "#3A3D46",
    summary: "#1A2234",
    summaryText: "#D8E6FF",
    badge: "#25252D",
    badgeText: "#B0B8C1",
    floating: "#FFFFFF",
    shadow: "0 5px 18px rgba(0, 0, 0, 0.36)",
  },
}

function InlineText({ text, colors }: { text: string; colors: typeof palette.light }) {
  const email = "support@safetag.kr"
  if (text === email) return <a href={`mailto:${email}`} style={{ color: "#3182F6", textDecoration: "underline", textUnderlineOffset: 3, overflowWrap: "anywhere" }}>{email}</a>
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g)
  return <>{parts.map((part, index) => {
    if (part.startsWith("**") && part.endsWith("**")) return <strong key={index} style={{ color: colors.text, fontWeight: 700 }}>{part.slice(2, -2)}</strong>
    if (part.startsWith("`") && part.endsWith("`")) return <code key={index} style={{ borderRadius: 5, backgroundColor: colors.badge, color: colors.text, padding: "2px 5px", fontSize: "0.92em" }}>{part.slice(1, -1)}</code>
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
    content: section.content.at(-1) === "" ? section.content.slice(0, -1) : section.content,
  }))
}

function formatDate(value: string) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return new Intl.DateTimeFormat("ko-KR", { year: "numeric", month: "long", day: "numeric" }).format(date)
}

function withScanLocationSection(legalDocument: LegalDocument, language: "ko" | "en", documentType: "terms" | "privacy"): LegalDocument {
  const isPrivacy = documentType === "privacy"
  const locationSection: LegalSection = language === "en"
    ? isPrivacy
      ? section("qr-scan-location", "Processing QR Scan Location Information", [
          "If a user permits location access in the browser during a QR scan, SafeTag may process the location available at the time of the scan.",
          "Categories: latitude, longitude, and, where necessary, location accuracy and scan time.",
          "Purpose: to support lost-item returns and allow the item owner to review where a QR code was scanned.",
          "A user may continue to scan QR codes and use basic SafeTag features even if location access is denied.",
          "Stored location data is managed with the related scan record and deleted according to the applicable data deletion policy.",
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

function getSummary(documentType: "terms" | "privacy", language: "ko" | "en") {
  if (language === "en") {
    return documentType === "terms"
      ? [
          "SafeTag connects an item's owner and finder through a QR tag and web-based reporting.",
          "A member's direct contact details are not displayed on the public QR page.",
          "Misuse and spam are prohibited; account closure and data deletion follow the Terms, Privacy Policy, and applicable law.",
        ]
      : [
          "SafeTag may process account, item, QR, message, and other information needed to provide the service.",
          "QR scan location is processed only when the scanner grants browser location permission.",
          "Sticker order and delivery details are processed when that feature is used; retention follows the Privacy Policy and applicable law.",
        ]
  }
  return documentType === "terms"
    ? [
        "QR 태그와 웹 제보를 통해 물품 소유자와 발견자의 연결을 지원합니다.",
        "공개 QR 화면에는 회원의 직접 연락처를 표시하지 않습니다.",
        "허위 정보와 스팸 등 서비스 악용은 금지되며, 계정 종료와 정보 삭제는 약관·처리방침 및 관계 법령에 따릅니다.",
      ]
    : [
        "서비스 제공에 필요한 계정·물품·QR·메시지 및 기타 이용 정보가 처리될 수 있습니다.",
        "QR 스캔 위치정보는 스캔한 사람이 브라우저에서 위치정보 제공을 허용한 경우에만 처리됩니다.",
        "스티커 주문·배송정보는 해당 기능 이용 시 처리되며, 보유와 파기는 처리방침 및 관계 법령에 따릅니다.",
      ]
}

export function LegalDocumentPage({ documentType }: { documentType: "terms" | "privacy" }) {
  const [, setLocation] = useLocation()
  const [document, setDocument] = useState<LegalDocument | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  const [showTopButton, setShowTopButton] = useState(false)
  const { language } = useLanguage()
  const { resolvedTheme, theme } = useTheme()
  const isDark = (resolvedTheme || theme) === "dark"
  const colors = isDark ? palette.dark : palette.light
  const isEnglish = language === "en"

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

  const renderedDocument = useMemo(
    () => isEnglish
      ? withScanLocationSection(documentType === "terms" ? termsDocumentEn : privacyDocumentEn, "en", documentType)
      : document ? withScanLocationSection(document, "ko", documentType) : null,
    [document, documentType, isEnglish],
  )

  useEffect(() => {
    if (renderedDocument) window.document.title = renderedDocument.title
    window.scrollTo({ top: 0, left: 0, behavior: "auto" })
  }, [renderedDocument])

  useEffect(() => {
    const handleScroll = () => setShowTopButton(window.scrollY > 320)
    handleScroll()
    window.addEventListener("scroll", handleScroll, { passive: true })
    return () => window.removeEventListener("scroll", handleScroll)
  }, [])

  const back = () => {
    const referrer = window.document.referrer
    if (referrer && new URL(referrer).origin === window.location.origin && window.history.length > 1) {
      window.history.back()
    } else {
      setLocation("/settings")
    }
  }

  const segmentButtonStyle = (active: boolean): CSSProperties => ({
    border: 0,
    borderRadius: 9,
    minHeight: 34,
    padding: "0 12px",
    backgroundColor: active ? colors.segmentActive : "transparent",
    color: active ? colors.text : colors.secondary,
    boxShadow: active && !isDark ? "0 1px 3px rgba(25,31,40,0.10)" : "none",
    fontSize: 13,
    fontWeight: active ? 700 : 600,
    whiteSpace: "nowrap",
    cursor: "pointer",
  })

  const pageTitle = renderedDocument?.title || (documentType === "terms" ? "SafeTag 서비스 이용약관" : "개인정보 처리방침")
  const summary = getSummary(documentType, language)

  return (
    <div style={{ minHeight: "100vh", backgroundColor: colors.page, color: colors.text, transition: "background-color 160ms ease, color 160ms ease" }}>
      <header style={{ position: "sticky", top: 0, zIndex: 30, height: 56, padding: "0 20px", display: "grid", gridTemplateColumns: "40px minmax(0, 1fr) 40px", alignItems: "center", borderBottom: `1px solid ${colors.border}`, backgroundColor: colors.header, boxSizing: "border-box" }}>
        <button type="button" onClick={back} aria-label={isEnglish ? "Go back" : "뒤로가기"} style={{ width: 36, height: 36, display: "flex", alignItems: "center", justifyContent: "center", border: 0, borderRadius: 10, backgroundColor: "transparent", color: colors.text, cursor: "pointer" }}>
          <ArrowLeft size={20} />
        </button>
        <nav aria-label={isEnglish ? "Legal documents" : "약관 문서 전환"} style={{ justifySelf: "center", display: "flex", alignItems: "center", gap: 3, padding: 3, borderRadius: 12, backgroundColor: colors.segment }}>
          <button type="button" aria-pressed={documentType === "terms"} onClick={() => setLocation("/terms")} style={segmentButtonStyle(documentType === "terms")}>{isEnglish ? "Terms" : "이용약관"}</button>
          <button type="button" aria-pressed={documentType === "privacy"} onClick={() => setLocation("/privacy")} style={segmentButtonStyle(documentType === "privacy")}>{isEnglish ? "Privacy" : "개인정보 처리방침"}</button>
        </nav>
        <span aria-hidden="true" />
      </header>

      <main style={{ width: "100%", maxWidth: 860, margin: "0 auto", paddingBottom: 48, boxSizing: "border-box" }}>
        <section style={{ padding: "12px 20px 16px" }}>
          <h1 style={{ margin: 0, fontSize: 22, lineHeight: 1.35, fontWeight: 800, letterSpacing: "-0.5px", color: isDark ? "#F4F4F6" : "#191F28", wordBreak: "keep-all" }}>{pageTitle}</h1>
          {renderedDocument?.description ? <p style={{ margin: "8px 0 0", color: colors.secondary, fontSize: 14, lineHeight: 1.65, wordBreak: "keep-all" }}>{renderedDocument.description}</p> : null}
          <div style={{ marginTop: 8, display: "inline-block", padding: "4px 10px", borderRadius: 8, backgroundColor: colors.badge, color: colors.badgeText, fontSize: 12.5, fontWeight: 600 }}>
            {isEnglish ? "Effective date" : "시행일"}: {renderedDocument?.effectiveDate || (loading ? (isEnglish ? "Loading" : "확인 중") : "—")}
          </div>
          {renderedDocument ? <div style={{ marginTop: 7, color: colors.muted, fontSize: 12 }}>{isEnglish ? "Version" : "버전"} {renderedDocument.version} · {isEnglish ? "Updated" : "최종 업데이트"} {renderedDocument.updatedDate}</div> : null}
        </section>

        <section aria-label={isEnglish ? "Key points" : "핵심 요약 안내"} style={{ margin: "0 20px 16px", backgroundColor: colors.summary, borderRadius: 18, padding: 18, boxSizing: "border-box" }}>
          <h2 style={{ margin: "0 0 12px", color: colors.summaryText, fontSize: 15, fontWeight: 800 }}>{isEnglish ? "Key points at a glance" : "핵심 요약 안내"}</h2>
          <ol style={{ margin: 0, padding: 0, listStyle: "none", display: "grid", gap: 9 }}>
            {summary.map((item, index) => <li key={index} style={{ display: "grid", gridTemplateColumns: "22px minmax(0, 1fr)", gap: 8, alignItems: "start", color: colors.summaryText, fontSize: 13.5, lineHeight: 1.65, wordBreak: "keep-all" }}>
              <span style={{ width: 20, height: 20, display: "inline-flex", alignItems: "center", justifyContent: "center", borderRadius: 7, backgroundColor: isDark ? "#2A3B58" : "#DCEAFF", fontSize: 11, fontWeight: 800 }}>{index + 1}</span>
              <span>{item}</span>
            </li>)}
          </ol>
        </section>

        {loading ? <div role="status" style={{ margin: "0 20px 12px", padding: 28, textAlign: "center", borderRadius: 18, backgroundColor: colors.card, color: colors.secondary, fontSize: 14 }}>{isEnglish ? "Loading document..." : "문서를 불러오는 중..."}</div> : null}
        {((error && !isEnglish) || !renderedDocument) && !loading ? <div role="alert" style={{ margin: "0 20px 12px", padding: 28, textAlign: "center", borderRadius: 18, backgroundColor: colors.card, color: colors.text }}>
          <p style={{ margin: 0, fontSize: 15, fontWeight: 700 }}>{isEnglish ? "The document could not be loaded." : "문서를 불러오지 못했습니다."}</p>
          <p style={{ margin: "8px 0 0", color: colors.secondary, fontSize: 13 }}>{isEnglish ? "Please try again later." : "잠시 후 다시 시도해주세요."}</p>
        </div> : null}

        {renderedDocument ? <div style={{ padding: "0 20px", display: "grid", gap: 12 }}>
          {renderedDocument.sections.map((item) => <section id={item.id} key={item.id} style={{ margin: 0, padding: 20, borderRadius: 18, backgroundColor: colors.card, border: `1px solid ${colors.border}`, boxSizing: "border-box", scrollMarginTop: 72 }}>
            <h2 style={{ margin: "0 0 10px", fontSize: 16, lineHeight: 1.45, fontWeight: 700, color: isDark ? "#F4F4F6" : "#191F28", wordBreak: "keep-all" }}>{item.title}</h2>
            <div style={{ display: "grid", gap: 8, color: isDark ? "#B0B8C1" : "#4E5968", fontSize: 14.5, lineHeight: 1.75, wordBreak: "keep-all", overflowWrap: "anywhere" }}>
              {item.content.map((line, index) => {
                if (!line) return <div key={index} style={{ height: 2 }} />
                if (line.startsWith("### ")) return <h3 key={index} style={{ margin: "8px 0 0", color: colors.text, fontSize: 14.5, lineHeight: 1.6, fontWeight: 700, wordBreak: "keep-all" }}>{line.slice(4)}</h3>
                if (line.startsWith("- ")) return <div key={index} style={{ display: "grid", gridTemplateColumns: "12px minmax(0, 1fr)", gap: 4, alignItems: "start" }}><span aria-hidden="true">•</span><span><InlineText text={line.slice(2)} colors={colors} /></span></div>
                if (/^\d+\. /.test(line)) return <div key={index} style={{ paddingLeft: 2 }}><InlineText text={line} colors={colors} /></div>
                if (line.startsWith("|")) return <p key={index} style={{ margin: 0, padding: 10, borderRadius: 10, backgroundColor: colors.segment, overflowX: "auto", whiteSpace: "pre-wrap", fontSize: 12.5, fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace" }}><InlineText text={line} colors={colors} /></p>
                return <p key={index} style={{ margin: 0 }}><InlineText text={line} colors={colors} /></p>
              })}
            </div>
          </section>)}
        </div> : null}
      </main>

      <footer style={{ padding: "24px 20px 32px", borderTop: `1px solid ${colors.border}`, color: colors.secondary, textAlign: "center", fontSize: 12.5 }}>
        <div style={{ display: "flex", justifyContent: "center", flexWrap: "wrap", gap: 18, marginBottom: 10 }}>
          <Link href="/privacy" style={{ color: colors.secondary, textDecoration: "none" }}>{isEnglish ? "Privacy Policy" : "개인정보 처리방침"}</Link>
          <Link href="/terms" style={{ color: colors.secondary, textDecoration: "none" }}>{isEnglish ? "Terms of Service" : "이용약관"}</Link>
        </div>
        © 2026 SafeTag. {isEnglish ? "All rights reserved." : "소중한 물건을 안전하게 지켜드립니다."}
      </footer>

      {showTopButton ? <button type="button" onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })} aria-label={isEnglish ? "Back to top" : "맨 위로"} style={{ position: "fixed", right: 20, bottom: 28, zIndex: 40, width: 42, height: 42, borderRadius: "9999px", display: "flex", alignItems: "center", justifyContent: "center", border: "1px solid #E5E8EB", backgroundColor: colors.floating, color: "#191F28", boxShadow: colors.shadow, cursor: "pointer" }}>
        <ArrowUp size={19} />
      </button> : null}
    </div>
  )
}

export function section(id: string, title: string, content: string[]): LegalSection { return { id, title, content } }
