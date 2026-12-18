import { useEffect, useState, type CSSProperties } from "react"
import { useQuery } from "@tanstack/react-query"
import { useTheme } from "next-themes"
import { Link } from "wouter"
import { Bell, ShieldCheck, QrCode, ShoppingBag, ScanLine, MessageCircle, ChevronRight, PackagePlus, Clock3 } from "lucide-react"
import { useNotifications } from "@/hooks/use-notifications"
import { useItems, useOwnerMessageConversations } from "@/hooks/use-items"
import { useAuth } from "@/hooks/use-auth"
import { fetchDashboardActivity } from "@/lib/items"
import { formatRelativeTime } from "@/lib/format-utils"
import { ErrorDiagnosticView } from "@/components/error-diagnostic-view"
import { MobileNav } from "@/components/layout/mobile-nav"

const C = { page: "#F2F4F6", ink: "#191F28", muted: "#6B7684", blue: "#3182F6", red: "#F04438", green: "#00A86B", white: "#FFFFFF" }
const card: CSSProperties = { background: C.white, borderRadius: 20, padding: 18, boxSizing: "border-box", boxShadow: "0 1px 3px rgba(0,0,0,.035)" }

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
  const pageBg = isDark ? "#101013" : C.page
  const surface = isDark ? "#1C1C22" : C.white
  const ink = isDark ? "#F4F4F6" : C.ink
  const muted = isDark ? "#A1A1AA" : C.muted

  return (
    <div style={{ minHeight: "100dvh", width: "100%", background: pageBg, color: ink, paddingBottom: "calc(92px + env(safe-area-inset-bottom))", boxSizing: "border-box", fontFamily: "Pretendard Variable, Pretendard, Inter, sans-serif", WebkitFontSmoothing: "antialiased" }}>
      <div style={{ width: "100%", maxWidth: 480, margin: "0 auto" }}>
        <header style={{ position: "sticky", top: 0, zIndex: 30, minHeight: 58, padding: "calc(10px + env(safe-area-inset-top)) 22px 8px", background: isDark ? "rgba(16,16,19,.92)" : "rgba(242,244,246,.94)", backdropFilter: "blur(12px)", display: "flex", alignItems: "center", justifyContent: "space-between", boxSizing: "border-box" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <img src="/safetag-logo.png" alt="" width={25} height={25} style={{ objectFit: "contain" }} onError={event => { event.currentTarget.style.visibility = "hidden" }} />
            <strong style={{ fontSize: 19, letterSpacing: "-.03em" }}>SafeTag</strong>
          </div>
          <Link href="/activity" aria-label={`알림 모음${unreadNotifications ? `, 읽지 않은 알림 ${unreadNotifications}건` : ""}`} style={{ width: 44, height: 44, borderRadius: 999, background: surface, color: ink, display: "grid", placeItems: "center", position: "relative", textDecoration: "none" }}>
            <Bell size={19} />
            {(unreadNotifications + unreadMessages) > 0 && <span style={{ position: "absolute", top: 0, right: 0, minWidth: 16, height: 16, padding: "0 4px", borderRadius: 99, background: C.red, color: "#fff", display: "grid", placeItems: "center", fontSize: 10, fontWeight: 800 }}>{Math.min(99, unreadNotifications + unreadMessages)}</span>}
          </Link>
        </header>

        <main style={{ padding: "8px 20px 28px", display: "flex", flexDirection: "column", gap: 14 }}>
          <section aria-label="보호 현황" style={{ ...card, background: lostCount > 0 ? (isDark ? "#321D21" : "#FFF0EF") : surface, border: lostCount > 0 ? "1px solid rgba(240,68,56,.35)" : (isDark ? "1px solid #2C3442" : "1px solid #FFFFFF"), padding: 20 }}>
            {showSkeleton ? <div aria-label="보호 현황 불러오는 중" style={{ height: 74, borderRadius: 12, background: isDark ? "#292932" : "#EDF0F3" }} /> : isError ? <ErrorDiagnosticView error={itemsError} onRetry={() => void refetch()} /> : <>
              <div style={{ display: "flex", alignItems: "center", gap: 8, color: C.blue, fontSize: 11, fontWeight: 800, letterSpacing: ".06em" }}><ShieldCheck size={15}/> SAFETAG PROTECTION</div>
              <div style={{ display: "flex", alignItems: "baseline", gap: 7, marginTop: 10 }}>
                <strong style={{ fontSize: 30, lineHeight: 1, letterSpacing: "-.05em", fontVariantNumeric: "tabular-nums" }}>{isLoading ? "—" : items.length}</strong>
                <span style={{ color: muted, fontSize: 14, fontWeight: 650 }}>개의 소지품을 관리하고 있어요</span>
              </div>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 15 }}>
                <span style={{ display: "inline-flex", alignItems: "center", gap: 6, borderRadius: 8, padding: "7px 10px", background: isDark ? "rgba(0,168,107,.16)" : "#E8F8F0", color: C.green, fontSize: 12, fontWeight: 750 }}><span style={{ width: 6, height: 6, borderRadius: 99, background: C.green }}/>보호 중 {isLoading ? "—" : protectedCount}개</span>
                <span style={{ display: "inline-flex", alignItems: "center", gap: 6, borderRadius: 8, padding: "7px 10px", background: lostCount ? (isDark ? "rgba(240,68,56,.16)" : "#FFE5E3") : (isDark ? "#292932" : "#F2F4F6"), color: lostCount ? C.red : muted, fontSize: 12, fontWeight: 750 }}>분실 중 {isLoading ? "—" : lostCount}개</span>
              </div>
            </>}
          </section>

          {hasUrgent && <Link href={lostCount > 0 ? "/items" : "/messages"} style={{ ...card, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, background: isDark ? "#252027" : "#191F28", color: "#FFFFFF", textDecoration: "none", padding: "16px 18px" }}>
            <span style={{ display: "flex", alignItems: "center", gap: 11, minWidth: 0 }}>
              <span style={{ width: 36, height: 36, borderRadius: 12, display: "grid", placeItems: "center", background: "rgba(240,68,56,.18)", color: "#FF7770", flexShrink: 0 }}>{lostCount > 0 ? <PackagePlus size={19}/> : <MessageCircle size={19}/>}</span>
              <span style={{ minWidth: 0 }}>
                <strong style={{ display: "block", fontSize: 14 }}>{lostCount > 0 && unreadMessages > 0 ? "확인이 필요한 항목이 있어요" : lostCount > 0 ? `분실 중인 물건 ${lostCount}개` : "새 습득 제보가 도착했어요"}</strong>
                <span style={{ display: "block", marginTop: 4, fontSize: 12, color: "#C5CBD3" }}>{lostCount > 0 && unreadMessages > 0 ? `분실 ${lostCount}개 · 읽지 않은 제보 ${unreadMessages}건` : lostCount > 0 ? "분실 상태와 회수 진행 상황을 확인하세요." : `읽지 않은 새 메시지 ${unreadMessages}건`}</span>
              </span>
            </span>
            <ChevronRight size={19} color="#FFFFFF" />
          </Link>}

          {items.length === 0 && !isLoading && <section style={{ ...card, textAlign: "center", padding: "22px 18px" }}>
            <span style={{ width: 48, height: 48, margin: "0 auto 12px", borderRadius: 16, background: isDark ? "#243B5B" : "#E8F3FF", color: C.blue, display: "grid", placeItems: "center" }}><PackagePlus size={23}/></span>
            <strong style={{ display: "block", fontSize: 16 }}>첫 소지품을 등록해 보세요</strong>
            <p style={{ margin: "6px 0 14px", color: muted, fontSize: 13, lineHeight: 1.5 }}>소지품 정보를 등록하면 전용 QR 코드로 분실에 대비할 수 있어요.</p>
            <Link href="/register?mode=create" style={{ display: "inline-flex", minHeight: 44, alignItems: "center", justifyContent: "center", padding: "0 18px", borderRadius: 12, background: C.blue, color: "#FFFFFF", fontSize: 13, fontWeight: 750, textDecoration: "none" }}>소지품 등록하기</Link>
          </section>}

          <section aria-label="최근 스캔 및 활동" style={{ ...card, padding: 0, overflow: "hidden", background: surface }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, padding: "17px 18px 12px" }}>
              <div><strong style={{ fontSize: 15 }}>최근 스캔 · 활동</strong><span style={{ display: "block", marginTop: 3, fontSize: 11.5, color: muted }}>최근에 발생한 주요 기록</span></div>
              <Link href="/activity" style={{ minHeight: 40, display: "inline-flex", alignItems: "center", gap: 4, color: C.blue, fontSize: 12, fontWeight: 750, textDecoration: "none", whiteSpace: "nowrap" }}>활동 전체 보기 <ChevronRight size={15}/></Link>
            </div>
            {activityError ? <div style={{ padding: "0 18px 16px" }}><ErrorDiagnosticView error={recentError} onRetry={() => void refetchActivity()} /></div> : activityLoading ? <div aria-label="최근 활동 불러오는 중" style={{ padding: "0 18px 18px", color: muted, fontSize: 13 }}>최근 활동을 불러오고 있어요.</div> : activity.length === 0 ? <div style={{ padding: "2px 18px 18px", color: muted, fontSize: 13 }}>아직 기록된 스캔이나 활동이 없습니다.</div> : activity.slice(0, 3).map((entry, index) => <Link key={entry.id} href={entry.type === "scan" && entry.itemId ? `/items?item=${encodeURIComponent(entry.itemId)}` : entry.type === "scan" ? "/activity" : "/messages"} style={{ display: "flex", alignItems: "center", gap: 11, padding: "12px 18px", borderTop: "1px solid " + (isDark ? "#30303A" : "#F0F2F4"), color: ink, textDecoration: "none" }}>
              <span style={{ width: 34, height: 34, borderRadius: 11, display: "grid", placeItems: "center", flexShrink: 0, background: entry.type === "scan" ? (isDark ? "#203B5B" : "#E8F3FF") : (isDark ? "#123629" : "#E6F9F0"), color: entry.type === "scan" ? C.blue : C.green }}>{entry.type === "scan" ? <ScanLine size={17}/> : <MessageCircle size={17}/>}</span>
              <span style={{ flex: 1, minWidth: 0 }}><strong style={{ display: "block", fontSize: 13, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{entry.itemName || (entry.type === "scan" ? "QR 스캔" : "새 알림")}</strong><span style={{ display: "block", marginTop: 3, fontSize: 11.5, color: muted, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{entry.message}</span></span>
              <span style={{ display: "inline-flex", alignItems: "center", gap: 4, color: muted, fontSize: 10.5, whiteSpace: "nowrap" }}><Clock3 size={11}/>{formatRelativeTime(entry.createdAt)}</span>
            </Link>)}
          </section>

          <section aria-label="실물 SafeTag QR 안내" style={{ ...card, background: isDark ? "#1A2638" : "#EAF3FF", border: "1px solid " + (isDark ? "#293B54" : "#DCEBFF"), padding: 18 }}>
            <div style={{ display: "flex", alignItems: "flex-start", gap: 12 }}>
              <span style={{ width: 42, height: 42, borderRadius: 13, display: "grid", placeItems: "center", background: isDark ? "#243B5B" : "#FFFFFF", color: C.blue, flexShrink: 0 }}><QrCode size={22}/></span>
              <span style={{ flex: 1, minWidth: 0 }}><strong style={{ display: "block", fontSize: 15 }}>실물 SafeTag QR로 더 간편하게</strong><span style={{ display: "block", marginTop: 5, color: muted, fontSize: 12.5, lineHeight: 1.55 }}>스티커·키링을 소지품에 부착하면 발견자가 QR을 스캔해 안전하게 연락할 수 있어요.</span></span>
            </div>
            <div style={{ display: "flex", gap: 8, marginTop: 15 }}>
              <Link href="/qr-order" style={{ flex: 1, minHeight: 44, display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 6, borderRadius: 11, background: C.blue, color: "#FFFFFF", textDecoration: "none", fontSize: 12.5, fontWeight: 750 }}><ShoppingBag size={15}/> QR 구매하기</Link>
              <Link href="/items/claim" style={{ flex: 1, minHeight: 44, display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 6, borderRadius: 11, background: isDark ? "#263448" : "#FFFFFF", color: isDark ? "#DCEBFF" : "#245EA8", textDecoration: "none", fontSize: 12.5, fontWeight: 750, border: "1px solid " + (isDark ? "#344A66" : "#D6E6FA") }}><QrCode size={15}/> 보유 QR 연결</Link>
            </div>
          </section>
        </main>
      </div>
      <MobileNav />
    </div>
  )
}
