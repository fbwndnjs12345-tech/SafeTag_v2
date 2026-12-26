import { useEffect, useState, type CSSProperties } from "react"
import "@/styleseed-toss-tokens.css"
import { useQuery } from "@tanstack/react-query"
import { useTheme } from "next-themes"
import { Link } from "wouter"
import { Bell, ShieldCheck, QrCode, Package, ScanLine, MessageCircle, ChevronRight, PackagePlus, AlertTriangle } from "lucide-react"
import { useNotifications } from "@/hooks/use-notifications"
import { useItems, useOwnerMessageConversations } from "@/hooks/use-items"
import { useAuth } from "@/hooks/use-auth"
import { fetchDashboardActivity } from "@/lib/items"
import { ErrorDiagnosticView } from "@/components/error-diagnostic-view"
import { MobileNav } from "@/components/layout/mobile-nav"

const C = { page: "var(--st-page)", ink: "var(--st-foreground)", muted: "var(--st-muted)", blue: "var(--st-brand)", red: "var(--st-danger)", green: "var(--st-success)", white: "var(--st-card)" }
const card: CSSProperties = { background: C.white, borderRadius: 20, boxSizing: "border-box", boxShadow: "0 2px 12px rgba(15,23,42,.045)" }

function formatActivityDate(value: string | number | Date) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ""
  return new Intl.DateTimeFormat("ko-KR", { year: "numeric", month: "2-digit", day: "2-digit" })
    .format(date).replace(/\. /g, ".").replace(/\.$/, "")
}

export default function DashboardHomePage() {
  const { user } = useAuth()
  const { data: items = [], isLoading, isError, error: itemsError, refetch } = useItems()
  const { data: conversations = [] } = useOwnerMessageConversations()
  const { data: notifications = [] } = useNotifications()
  const { data: activity = [], isLoading: activityLoading, isError: activityError, error: recentError, refetch: refetchActivity } = useQuery({
    queryKey: ["dashboard-home-activity", user?.id],
    queryFn: () => fetchDashboardActivity(3),
    enabled: !!user,
    staleTime: 15000,
    refetchOnWindowFocus: true,
  })
  const [showSkeleton, setShowSkeleton] = useState(false)
  const { resolvedTheme } = useTheme()
  const isDark = resolvedTheme === "dark"
  useEffect(() => {
    if (!isLoading) { setShowSkeleton(false); return }
    const timer = window.setTimeout(() => setShowSkeleton(true), 150)
    return () => window.clearTimeout(timer)
  }, [isLoading])

  const lostCount = items.filter(item => item.status === "lost").length
  const protectedCount = items.length - lostCount
  const unreadMessages = conversations.reduce((sum, conversation) => sum + conversation.unreadCount, 0)
  const unreadNotifications = notifications.filter(notification => !notification.read).length
  const hasUrgent = lostCount > 0 || unreadMessages > 0
  const pageBg = isDark ? "var(--st-page)" : C.page
  const surface = isDark ? "var(--st-card)" : C.white
  const ink = isDark ? "var(--st-foreground)" : C.ink
  const muted = isDark ? "var(--st-muted)" : C.muted
  const border = isDark ? "1px solid var(--st-border)" : "1px solid var(--st-border)"

  return (
    <div className="st-home-page" style={{ minHeight: "100dvh", width: "100%", background: pageBg, color: ink, paddingBottom: "calc(128px + env(safe-area-inset-bottom))", boxSizing: "border-box", fontFamily: "Pretendard Variable, Pretendard, Inter, sans-serif", WebkitFontSmoothing: "antialiased" }}>
      <div style={{ width: "100%", maxWidth: 480, margin: "0 auto" }}>
        <header style={{ position: "sticky", top: 0, zIndex: 30, minHeight: 62, padding: "calc(10px + env(safe-area-inset-top)) 22px 8px", background: isDark ? "rgba(16,16,19,.92)" : "rgba(242,244,246,.94)", backdropFilter: "blur(16px)", display: "flex", alignItems: "center", justifyContent: "space-between", boxSizing: "border-box" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <img src="/safetag-logo.png" alt="" width={25} height={25} style={{ objectFit: "contain" }} onError={event => { event.currentTarget.style.visibility = "hidden" }} />
            <strong style={{ fontSize: 19, letterSpacing: "-.03em", color: ink }}>SafeTag</strong>
          </div>
          <Link href="/activity" aria-label={`알림 모음${unreadNotifications + unreadMessages ? `, 읽지 않은 알림 ${unreadNotifications + unreadMessages}건` : ""}`} style={{ width: 44, height: 44, borderRadius: 999, background: surface, border: isDark ? "1px solid var(--st-border)" : "1px solid rgba(226,232,240,.8)", boxShadow: "0 1px 3px rgba(15,23,42,.06)", color: ink, display: "grid", placeItems: "center", position: "relative", textDecoration: "none" }}>
            <Bell size={19} />
            {(unreadNotifications + unreadMessages) > 0 && <span aria-hidden="true" style={{ position: "absolute", top: 7, right: 7, width: 8, height: 8, borderRadius: 99, background: C.red, boxShadow: `0 0 0 2px ${surface}` }} />}
          </Link>
        </header>

        <main style={{ padding: "10px 20px 0", display: "flex", flexDirection: "column", gap: 20 }}>
          <section aria-label="보호 현황" style={{ position: "relative", overflow: "hidden", borderRadius: 24, padding: 24, color: "#FFFFFF", background: "var(--st-brand)", boxShadow: "0 12px 28px rgba(37,99,235,.22)" }}>
            <div aria-hidden="true" style={{ position: "absolute", width: 190, height: 190, borderRadius: "50%", right: -72, top: -88, background: "rgba(255,255,255,.09)" }} />
            <div aria-hidden="true" style={{ position: "absolute", width: 130, height: 130, borderRadius: "50%", right: 18, bottom: -94, background: "rgba(165,180,252,.13)" }} />
            {showSkeleton ? <div aria-label="보호 현황 불러오는 중" style={{ height: 104, borderRadius: 14, background: "rgba(255,255,255,.16)" }} /> : isError ? <div style={{ position: "relative" }}><ErrorDiagnosticView error={itemsError} onRetry={() => void refetch()} /></div> : <div style={{ position: "relative", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
              <div style={{ minWidth: 0, flex: 1 }}>
                <span style={{ display: "inline-flex", alignItems: "center", gap: 7, borderRadius: 999, padding: "6px 11px", background: lostCount > 0 ? "rgba(251,146,60,.22)" : "rgba(255,255,255,.15)", color: "#FFFFFF", fontSize: 11, fontWeight: 700, backdropFilter: "blur(4px)" }}>
                  {lostCount > 0 ? <AlertTriangle size={13}/> : <span style={{ width: 6, height: 6, borderRadius: 99, background: "#86EFAC", boxShadow: "0 0 0 3px rgba(134,239,172,.16)" }}/>}
                  {lostCount > 0 ? "분실 모드 작동 중" : "실시간 보호 가동 중"}
                </span>
                <h1 style={{ margin: "14px 0 0", fontSize: 24, lineHeight: 1.32, letterSpacing: "-.045em", fontWeight: 800, wordBreak: "keep-all" }}>
                  {isLoading ? "소지품을 안전하게 관리하고 있어요" : <>소지품 {items.length}개를<br/>안전하게 지키고 있어요</>}
                </h1>
                <div style={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: 7, marginTop: 17 }}>
                  <span style={{ borderRadius: 999, padding: "7px 11px", background: "rgba(255,255,255,.16)", color: "#FFFFFF", fontSize: 11, fontWeight: 650 }}>보호 중 {isLoading ? "—" : protectedCount}개</span>
                  <span style={{ borderRadius: 999, padding: "7px 11px", background: "rgba(255,255,255,.16)", color: "#FFFFFF", fontSize: 11, fontWeight: 650 }}>분실 중 {isLoading ? "—" : lostCount}개</span>
                </div>
              </div>
              <div aria-hidden="true" style={{ width: 76, height: 76, flexShrink: 0, borderRadius: 23, display: "grid", placeItems: "center", background: "rgba(255,255,255,.15)", border: "1px solid rgba(255,255,255,.18)", boxShadow: "0 8px 24px rgba(30,64,175,.16)", backdropFilter: "blur(8px)" }}>
                <ShieldCheck size={43} strokeWidth={1.55} color="#FFFFFF" />
                <span style={{ position: "absolute", right: 31, top: 43, width: 8, height: 8, borderRadius: 99, background: "#86EFAC", boxShadow: "0 0 0 4px rgba(134,239,172,.18)" }} />
              </div>
            </div>}
          </section>

          {hasUrgent && <Link href={lostCount > 0 ? "/items" : "/messages"} style={{ ...card, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, padding: 16, background: isDark ? "#2A1D22" : "var(--st-danger-tint)", border: isDark ? "1px solid #63343A" : "1px solid #FAD9D6", color: ink, textDecoration: "none" }}>
            <span style={{ display: "flex", alignItems: "center", gap: 12, minWidth: 0 }}>
              <span style={{ width: 40, height: 40, borderRadius: 14, display: "grid", placeItems: "center", background: isDark ? "rgba(240,68,56,.18)" : "var(--st-danger-tint)", color: C.red, flexShrink: 0 }}>{lostCount > 0 ? <PackagePlus size={20}/> : <MessageCircle size={20}/>}</span>
              <span style={{ minWidth: 0 }}>
                <strong style={{ display: "block", fontSize: 14 }}>{lostCount > 0 && unreadMessages > 0 ? "확인이 필요한 항목이 있어요" : lostCount > 0 ? `분실 중인 물건 ${lostCount}개` : "새 습득 제보가 도착했어요"}</strong>
                <span style={{ display: "block", marginTop: 4, fontSize: 12, color: muted }}>{lostCount > 0 && unreadMessages > 0 ? `분실 ${lostCount}개 · 읽지 않은 제보 ${unreadMessages}건` : lostCount > 0 ? "분실 상태와 회수 진행 상황을 확인하세요." : `읽지 않은 새 메시지 ${unreadMessages}건`}</span>
              </span>
            </span>
            <ChevronRight size={19} color={C.red} />
          </Link>}

          <section className="st-home-actions" aria-label="빠른 실행" style={{ display: "grid", gridTemplateColumns: "repeat(2,minmax(0,1fr))", gap: 12 }}>
            <Link href="/items/claim" style={{ ...card, minHeight: 142, padding: 17, border: border, textDecoration: "none", color: ink, display: "flex", flexDirection: "column", alignItems: "flex-start", justifyContent: "space-between" }}>
              <span style={{ width: 42, height: 42, borderRadius: 14, display: "grid", placeItems: "center", background: isDark ? "#203B5B" : "var(--st-brand-tint)", color: C.blue }}><QrCode size={22}/></span>
              <span style={{ display: "block", marginTop: 16 }}><strong style={{ display: "block", fontSize: 14, letterSpacing: "-.02em" }}>실물 QR 연결</strong><span style={{ display: "block", marginTop: 5, color: muted, fontSize: 11, lineHeight: 1.45 }}>스티커·키링 스캔 등록</span></span>
            </Link>
            <Link href="/items" style={{ ...card, minHeight: 142, padding: 17, border: border, textDecoration: "none", color: ink, display: "flex", flexDirection: "column", alignItems: "flex-start", justifyContent: "space-between" }}>
              <span style={{ width: 42, height: 42, borderRadius: 14, display: "grid", placeItems: "center", background: isDark ? "#303039" : "#EEF1F4", color: isDark ? "#E4E4E7" : "#475569" }}><Package size={22}/></span>
              <span style={{ display: "block", marginTop: 16 }}><strong style={{ display: "block", fontSize: 14, letterSpacing: "-.02em" }}>내 물건 관리</strong><span style={{ display: "block", marginTop: 5, color: muted, fontSize: 11, lineHeight: 1.45 }}>총 {isLoading ? "—" : items.length}개 소지품 보기</span></span>
            </Link>
          </section>

          {items.length === 0 && !isLoading && !isError && <section style={{ ...card, padding: 19, border: border, textAlign: "center" }}>
            <span style={{ width: 46, height: 46, margin: "0 auto 11px", borderRadius: 15, background: isDark ? "#243B5B" : "var(--st-brand-tint)", color: C.blue, display: "grid", placeItems: "center" }}><PackagePlus size={22}/></span>
            <strong style={{ display: "block", fontSize: 15 }}>첫 소지품을 등록해 보세요</strong>
            <p style={{ margin: "6px 0 13px", color: muted, fontSize: 12, lineHeight: 1.55 }}>소지품 정보를 등록하면 전용 QR 코드로 분실에 대비할 수 있어요.</p>
            <Link href="/register?mode=create" style={{ display: "inline-flex", minHeight: 42, alignItems: "center", justifyContent: "center", padding: "0 17px", borderRadius: 12, background: C.blue, color: "#FFFFFF", fontSize: 12, fontWeight: 750, textDecoration: "none" }}>소지품 등록하기</Link>
          </section>}

          <section aria-label="최근 활동" style={{ ...card, padding: 0, overflow: "hidden", background: surface, border: border }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, padding: "17px 18px 13px" }}>
              <strong style={{ fontSize: 16, fontWeight: 750 }}>최근 활동</strong>
              <Link href="/activity" style={{ minHeight: 40, display: "inline-flex", alignItems: "center", gap: 3, color: C.blue, fontSize: 12, fontWeight: 750, textDecoration: "none", whiteSpace: "nowrap" }}>전체 보기 <ChevronRight size={15}/></Link>
            </div>
            {activityError ? <div style={{ padding: "0 18px 16px" }}><ErrorDiagnosticView error={recentError} onRetry={() => void refetchActivity()} /></div> : activityLoading ? <div aria-label="최근 활동 불러오는 중" style={{ padding: "0 18px 18px", color: muted, fontSize: 13 }}>최근 활동을 불러오고 있어요.</div> : activity.length === 0 ? <div style={{ padding: "2px 18px 19px", color: muted, fontSize: 12, textAlign: "center" }}>아직 기록된 활동이 없습니다.</div> : activity.slice(0, 3).map(entry => {
              const isScan = entry.type === "scan"
              const title = isScan ? "QR 태그 스캔 감지" : (entry.message || "새로운 메시지 도착")
              const activityDate = new Date(entry.createdAt)
              const dateTime = Number.isNaN(activityDate.getTime()) ? undefined : activityDate.toISOString()
              const subtitle = isScan
                ? (entry.message || entry.itemName || "등록된 QR 태그의 스캔 기록이 있습니다.")
                : (entry.itemName && entry.itemName !== "알림" ? entry.itemName : "습득자와의 대화 내용을 확인해 보세요.")
              return <Link key={entry.id} href={isScan && entry.itemId ? `/items?item=${encodeURIComponent(entry.itemId)}` : isScan ? "/activity" : "/messages"} style={{ display: "flex", alignItems: "center", gap: 11, padding: "13px 18px", borderTop: border, color: ink, textDecoration: "none" }}>
                <span style={{ width: 40, height: 40, borderRadius: 999, display: "grid", placeItems: "center", flexShrink: 0, background: isScan ? (isDark ? "#203B5B" : "var(--st-brand-tint)") : (isDark ? "#123629" : "#E6F9F0"), color: isScan ? C.blue : C.green }}>{isScan ? <ScanLine size={18}/> : <MessageCircle size={18}/>}</span>
                <span style={{ flex: 1, minWidth: 0 }}><strong style={{ display: "block", fontSize: 13, fontWeight: 700, color: ink }}>{title}</strong><span style={{ display: "block", marginTop: 4, fontSize: 11.5, color: muted, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{subtitle}</span></span>
                <time dateTime={dateTime} style={{ color: muted, fontSize: 10.5, whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums" }}>{formatActivityDate(entry.createdAt)}</time>
              </Link>
            })}
          </section>

          <Link href="/qr-order" style={{ display: "flex", alignItems: "center", gap: 11, padding: "13px 15px", borderRadius: 16, background: isDark ? "#1A2638" : "var(--st-brand-tint)", border: isDark ? "1px solid #293B54" : "1px solid #DCEBFF", textDecoration: "none", color: ink }}>
            <span style={{ width: 36, height: 36, borderRadius: 12, background: isDark ? "#243B5B" : "#FFFFFF", color: C.blue, display: "grid", placeItems: "center", flexShrink: 0 }}><QrCode size={19}/></span>
            <span style={{ flex: 1, minWidth: 0 }}><strong style={{ display: "block", fontSize: 12.5 }}>실물 SafeTag QR</strong><span style={{ display: "block", marginTop: 3, color: muted, fontSize: 11 }}>스티커·키링으로 소지품을 더 간편하게 보호하세요.</span></span>
            <ChevronRight size={17} color={C.blue}/>
          </Link>
        </main>
      </div>
      <MobileNav />
    </div>
  )
}
