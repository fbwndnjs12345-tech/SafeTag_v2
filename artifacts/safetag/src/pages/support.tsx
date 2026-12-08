import { useEffect, useState } from "react"
import { Link, useLocation } from "wouter"
import { ArrowLeft, ChevronDown, MessageCircle, Search } from "lucide-react"
import { useAuth } from "@/hooks/use-auth"
import { supabase } from "@/lib/supabase"
import { ErrorDiagnosticView } from "@/components/error-diagnostic-view"

const categories = [
  ["account","계정 · 로그인"],["qr","QR · 물품"],["purchase","QR 스티커 구매"],["lost_found","분실물 · 습득"],
  ["technical","오류 · 기술 문제"],["privacy","개인정보 · 보안"],["report","신고 · 부적절한 콘텐츠"],["other","기타"],
] as const

const fallbackFaqs = [
  ["QR 코드는 어떻게 사용하나요?","물건을 등록하고 QR을 연결한 뒤 스티커를 부착하면 됩니다.","qr"],
  ["QR을 스캔한 사람은 회원가입해야 하나요?","아니요. 습득자는 회원가입 없이 QR을 스캔하고 소유자에게 연락할 수 있습니다.","lost_found"],
  ["QR 스티커는 어디서 구매하나요?","QR 스티커는 네이버 스마트스토어에서 구매할 수 있습니다.","purchase"],
  ["물건을 분실했을 때 어떻게 하나요?","SafeTag에서 물건 상태를 분실로 변경하고 QR 스캔 알림과 메시지를 확인하세요.","lost_found"],
  ["개인정보를 안전하게 보호할 수 있나요?","필요한 정보만 공개하고 연락은 SafeTag 메시지로 처리할 수 있습니다.","privacy"],
] as const

type Ticket = {
  id: string
  category: string
  subject: string
  message: string
  status: string
  created_at: string
  lastMessageAt?: string
  summary?: string
}
type Faq = { id: string; category: string; question: string; answer: string; sort_order: number }

const categoryLabel = (value: string) => categories.find(([key]) => key === value)?.[1] ?? "기타"
const statusLabel = (value: string) =>
  ({ open: "답변 대기", in_progress: "답변 대기", resolved: "답변 완료", closed: "답변 완료" }[value] ?? "답변 대기")

export default function SupportPage() {
  const { user, loading } = useAuth()
  const [, setLocation] = useLocation()
  const [tickets, setTickets] = useState<Ticket[]>([])
  const [ticketsLoading, setTicketsLoading] = useState(true)
  const [showTicketsSkeleton, setShowTicketsSkeleton] = useState(false)
  const [faqs, setFaqs] = useState<Faq[]>([])
  const [error, setError] = useState("")
  const [errorDetail, setErrorDetail] = useState<unknown>(null)
  const [search, setSearch] = useState("")
  const [expandedFaq, setExpandedFaq] = useState<string | null>(null)
  const [showAllTickets, setShowAllTickets] = useState(false)
  const [isDark, setIsDark] = useState(false)

  useEffect(() => {
    const updateTheme = () => setIsDark(document.documentElement.classList.contains("dark"))
    updateTheme()
    const observer = new MutationObserver(updateTheme)
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] })
    return () => observer.disconnect()
  }, [])

  const loadTickets = async () => {
    if (!user) { setTicketsLoading(false); return }
    setTicketsLoading(true)
    const { data, error } = await supabase
      .from("support_tickets")
      .select("id,user_id,category,subject,message,status,created_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })

    if (error) {
      setError("문의 내역을 불러오지 못했습니다.")
      setErrorDetail(error)
      setTicketsLoading(false)
      return
    }

    setError("")
    setErrorDetail(null)
    const rows = (data ?? []) as Ticket[]
    if (!rows.length) {
      setTickets([])
      setTicketsLoading(false)
      return
    }

    const { data: replyRows } = await supabase
      .from("support_replies")
      .select("ticket_id,message,created_at")
      .in("ticket_id", rows.map(ticket => ticket.id))
      .order("created_at", { ascending: false })

    const latest = new Map<string, { message: string; created_at: string }>()
    for (const row of replyRows ?? []) {
      if (!latest.has(row.ticket_id)) latest.set(row.ticket_id, { message: row.message, created_at: row.created_at })
    }
    setTickets(rows.map(ticket => ({
      ...ticket,
      lastMessageAt: latest.get(ticket.id)?.created_at ?? ticket.created_at,
      summary: latest.get(ticket.id)?.message ?? ticket.message,
    })))
    setTicketsLoading(false)
  }

  const loadFaqs = async () => {
    const { data } = await supabase
      .from("support_faqs")
      .select("id,category,question,answer,sort_order")
      .eq("is_published", true)
      .order("sort_order")
    setFaqs(data ?? [])
  }

  useEffect(() => {
    if (!ticketsLoading) { setShowTicketsSkeleton(false); return }
    const timer = window.setTimeout(() => setShowTicketsSkeleton(true), 150)
    return () => window.clearTimeout(timer)
  }, [ticketsLoading])

  useEffect(() => {
    void loadFaqs()
    if (user) void loadTickets()
  }, [user?.id])

  if (loading) {
    return <div style={{ minHeight: "100dvh", backgroundColor: "#F4F5F7", padding: 20, boxSizing: "border-box" }}><style>{`@keyframes safetagShimmer{0%{background-position:100% 0}100%{background-position:-100% 0}}`}</style><div style={{maxWidth:600,margin:"0 auto",height:56,borderRadius:20,background:"linear-gradient(90deg,#EAECEF 25%,#F5F6F8 50%,#EAECEF 75%)",backgroundSize:"200% 100%",animation:"safetagShimmer 1.35s ease-in-out infinite"}}/><div style={{maxWidth:600,margin:"24px auto 0",height:120,borderRadius:20,background:"linear-gradient(90deg,#EAECEF 25%,#F5F6F8 50%,#EAECEF 75%)",backgroundSize:"200% 100%",animation:"safetagShimmer 1.35s ease-in-out infinite"}}/></div>
  }

  if (!user) {
    return <div style={{ minHeight: "100dvh", display: "grid", placeItems: "center", padding: 24, textAlign: "center", backgroundColor: "#F4F5F7", color: "#191F28" }}>
      <div>
        <p style={{ margin: 0, fontWeight: 700 }}>로그인이 필요합니다.</p>
        <Link href="/login" style={{ display: "inline-block", marginTop: 16, color: "#3182F6", fontWeight: 700 }}>로그인하기</Link>
      </div>
    </div>
  }

  const faqItems = (faqs.length
    ? faqs
        .filter(faq => !faq.question.includes("비밀번호를 잊어버렸어요"))
        .map(faq => [faq.question, faq.answer] as const)
    : fallbackFaqs.map(([question, answer]) => [question, answer] as const)
  ).slice(0, 5)

  const normalizedSearch = search.trim().toLocaleLowerCase()
  const filteredFaqs = faqItems.filter(([question, answer]) =>
    !normalizedSearch || `${question} ${answer}`.toLocaleLowerCase().includes(normalizedSearch)
  )
  const visibleTickets = showAllTickets ? tickets : tickets.slice(0, 2)
  const hiddenTicketCount = Math.max(0, tickets.length - 2)
  const pageBackground = isDark ? "#101013" : "#F4F5F7"
  const cardBackground = isDark ? "#1C1C22" : "#FFFFFF"
  const primaryText = isDark ? "#F4F4F6" : "#191F28"
  const secondaryText = isDark ? "#A6A6B0" : "#4E5968"
  const divider = isDark ? "#303039" : "#F2F4F6"

  return (
    <div style={{ minHeight: "100dvh", backgroundColor: pageBackground, color: primaryText, paddingBottom: 48, boxSizing: "border-box" }}>
      <header style={{ height: 56, padding: "0 20px", display: "flex", alignItems: "center", gap: 12, backgroundColor: pageBackground, boxSizing: "border-box" }}>
        <button
          type="button"
          onClick={() => setLocation("/settings")}
          aria-label="설정으로 돌아가기"
          style={{ width: 36, height: 36, display: "flex", alignItems: "center", justifyContent: "center", border: 0, borderRadius: 10, background: "transparent", color: primaryText, cursor: "pointer" }}
        >
          <ArrowLeft size={20} />
        </button>
        <strong style={{ fontSize: 20, fontWeight: 700 }}>고객센터</strong>
      </header>

      <main style={{ width: "100%", maxWidth: 600, margin: "0 auto", boxSizing: "border-box" }}>
        <section style={{ padding: "8px 20px 16px" }}>
          <h1 style={{ margin: 0, fontSize: 22, fontWeight: 800, lineHeight: 1.38, letterSpacing: "-0.5px" }}>
            무엇을 도와드릴까요?
          </h1>
          <div style={{ position: "relative", marginTop: 14 }}>
            <Search aria-hidden="true" size={18} style={{position:"absolute",left:14,top:15,color:isDark?"#A1A1AA":"#667085",pointerEvents:"none"}}/>
            <input
              type="search"
              value={search}
              onChange={event => setSearch(event.target.value)}
              placeholder="궁금한 내용을 검색해 보세요"
              aria-label="자주 묻는 질문 검색"
              style={{
                width: "100%", boxSizing: "border-box", height: 48, borderRadius: 14,
                backgroundColor: isDark ? "#1C1C22" : "#FFFFFF", border: "none",
                padding: "0 16px 0 44px", fontSize: 15, color: primaryText,
                boxShadow: "0 1px 3px rgba(0,0,0,0.04)", outline: "none",
              }}
            />
          </div>
        </section>

        <section>
          <h2 style={{ margin: "12px 20px 8px", fontSize: 14, fontWeight: 700, color: secondaryText }}>
            자주 묻는 질문
          </h2>
          <div style={{ margin: "0 20px", backgroundColor: cardBackground, borderRadius: 20, overflow: "hidden" }}>
            {filteredFaqs.length === 0 ? (
              <p style={{ margin: 0, padding: "20px 18px", color: secondaryText, fontSize: 13.5, lineHeight: 1.6 }}>
                검색 결과가 없습니다. 다른 키워드로 검색해 보세요.
              </p>
            ) : filteredFaqs.map(([question, answer], index) => {
              const isExpanded = expandedFaq === question
              return (
                <div key={question} style={{ borderTop: index === 0 ? "none" : `1px solid ${divider}` }}>
                  <button
                    type="button"
                    aria-expanded={isExpanded}
                    onClick={() => setExpandedFaq(isExpanded ? null : question)}
                    style={{
                      width: "100%", display: "flex", alignItems: "center", gap: 10,
                      padding: "16px 18px", border: 0, background: "transparent",
                      color: primaryText, textAlign: "left", cursor: "pointer", boxSizing: "border-box",
                    }}
                  >
                    <span style={{ color: "#3182F6", fontSize: 15, fontWeight: 800, flexShrink: 0 }}>Q.</span>
                    <span style={{ flex: 1, minWidth: 0, fontSize: 15, fontWeight: 600, lineHeight: 1.45 }}>{question}</span>
                    <ChevronDown
                      size={18}
                      style={{ flexShrink: 0, color: secondaryText, transform: isExpanded ? "rotate(180deg)" : "rotate(0deg)", transition: "transform 180ms ease" }}
                    />
                  </button>
                  <div style={{
                    display: "grid", gridTemplateRows: isExpanded ? "1fr" : "0fr",
                    transition: "grid-template-rows 180ms ease",
                  }}>
                    <div style={{ overflow: "hidden" }}>
                      <p style={{
                        margin: 0, backgroundColor: isDark ? "#25252D" : "#F9FAFB",
                        padding: isExpanded ? "14px 18px" : "0 18px",
                        fontSize: 14, lineHeight: 1.55, color: secondaryText,
                        opacity: isExpanded ? 1 : 0, transition: "padding 180ms ease, opacity 180ms ease",
                      }}>
                        {answer}
                      </p>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        </section>

        <section style={{ margin: "24px 20px 0" }}>
          <h2 style={{ margin: "0 0 8px", fontSize: 14, fontWeight: 700, color: secondaryText }}>
            1:1 채팅 상담
          </h2>
          <div style={{ backgroundColor: cardBackground, borderRadius: 20, padding: 20, boxSizing: "border-box" }}>
            <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: primaryText }}>
              도움이 더 필요하신가요?
            </h3>
            <p style={{ margin: "4px 0 0", fontSize: 13.5, lineHeight: 1.5, color: secondaryText }}>
              상담원과 1:1 채팅으로 빠르게 해결해 드려요
            </p>
            <button
              type="button"
              onClick={() => setLocation("/support/chat")}
              style={{
                marginTop: 16, width: "100%", height: 50, borderRadius: 14,
                backgroundColor: "#3182F6", color: "#FFFFFF", fontSize: 15,
                fontWeight: 700, border: "none", cursor: "pointer", display: "flex",
                alignItems: "center", justifyContent: "center", gap: 8,
              }}
            >
              <MessageCircle size={18} />
              새 1:1 채팅 문의하기
            </button>

            <div style={{ borderTop: `1px solid ${divider}`, marginTop: 18, paddingTop: 14 }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 4 }}>
                <h3 style={{ margin: 0, fontSize: 14, fontWeight: 700, color: primaryText }}>내 문의 내역</h3>
                <span style={{ fontSize: 12, color: secondaryText }}>{tickets.length}건</span>
              </div>
              {ticketsLoading && showTicketsSkeleton ? <div aria-label="문의 내역 불러오는 중" style={{paddingTop:6}}><style>{`@keyframes safetagShimmer{0%{background-position:100% 0}100%{background-position:-100% 0}}`}</style>{[0,1].map(index=><div key={index} style={{display:"flex",alignItems:"center",gap:12,padding:"15px 0",borderTop:`1px solid ${divider}`}}><span style={{flex:1,display:"flex",flexDirection:"column",gap:9}}><span style={{width:"58%",height:13,borderRadius:6,background:isDark?"linear-gradient(90deg,#1C1C22 25%,#26262E 50%,#1C1C22 75%)":"linear-gradient(90deg,#EAECEF 25%,#F5F6F8 50%,#EAECEF 75%)",backgroundSize:"200% 100%",animation:"safetagShimmer 1.35s ease-in-out infinite"}}/><span style={{width:"34%",height:10,borderRadius:6,background:isDark?"linear-gradient(90deg,#1C1C22 25%,#26262E 50%,#1C1C22 75%)":"linear-gradient(90deg,#EAECEF 25%,#F5F6F8 50%,#EAECEF 75%)",backgroundSize:"200% 100%",animation:"safetagShimmer 1.35s ease-in-out infinite"}}/></span><span style={{width:64,height:24,borderRadius:999,background:isDark?"#26262E":"#EAECEF"}}/></div>)}</div> : tickets.length === 0 ? (
                <p style={{ margin: 0, padding: "16px 0 4px", fontSize: 13, color: secondaryText }}>
                  아직 문의 내역이 없습니다.
                </p>
              ) : (
                <>
                  {visibleTickets.map(ticket => {
                    const completed = ticket.status === "resolved" || ticket.status === "closed"
                    return (
                      <button
                        key={ticket.id}
                        type="button"
                        onClick={() => setLocation("/support/chat?threadId=" + encodeURIComponent(ticket.id))}
                        style={{
                          width: "100%", display: "flex", alignItems: "center", gap: 12,
                          padding: "13px 0", border: 0, borderTop: `1px solid ${divider}`,
                          background: "transparent", color: primaryText, textAlign: "left",
                          cursor: "pointer", boxSizing: "border-box",
                        }}
                      >
                        <span style={{ flex: 1, minWidth: 0 }}>
                          <strong style={{
                            display: "block", overflow: "hidden", textOverflow: "ellipsis",
                            whiteSpace: "nowrap", fontSize: 14, fontWeight: 650,
                          }}>
                            {ticket.subject || categoryLabel(ticket.category)}
                          </strong>
                          <span style={{ display: "block", marginTop: 5, fontSize: 11.5, color: secondaryText }}>
                            {new Date(ticket.lastMessageAt || ticket.created_at).toLocaleString("ko-KR", {
                              month: "short", day: "numeric", hour: "2-digit", minute: "2-digit",
                            })}
                          </span>
                        </span>
                        <span style={{
                          flexShrink: 0, padding: "5px 9px", borderRadius: 999,
                          backgroundColor: completed ? (isDark ? "#16382C" : "#E6F9F0") : (isDark ? "#303039" : "#F2F4F6"),
                          color: completed ? "#00A86B" : secondaryText,
                          fontSize: 11.5, fontWeight: 700,
                        }}>
                          {statusLabel(ticket.status)}
                        </span>
                      </button>
                    )
                  })}
                  {hiddenTicketCount > 0 && (
                    <button
                      type="button"
                      onClick={() => setShowAllTickets(value => !value)}
                      style={{
                        width: "100%", minHeight: 40, marginTop: 4, border: 0,
                        borderTop: `1px solid ${divider}`, background: "transparent",
                        color: "#3182F6", fontSize: 13, fontWeight: 700, cursor: "pointer",
                      }}
                    >
                      {showAllTickets ? "문의 내역 접기" : `이전 문의 ${hiddenTicketCount}건 더보기`}
                    </button>
                  )}
                </>
              )}
            </div>
          </div>
        </section>

        {error && <div style={{ margin: "12px 20px 0" }}><ErrorDiagnosticView error={errorDetail ?? error} onRetry={() => void loadTickets()} /></div>}
      </main>
    </div>
  )
}
