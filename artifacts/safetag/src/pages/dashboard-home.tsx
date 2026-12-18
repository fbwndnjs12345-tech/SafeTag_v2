import { useEffect, useState, type CSSProperties } from "react"
import { useTheme } from "next-themes"
import { useNotifications } from "@/hooks/use-notifications"
import { MobileNav } from "@/components/layout/mobile-nav"
import { Link } from "wouter"
import {
  Bell, Briefcase, Key, Tag, Trophy, Wallet, Umbrella, CreditCard,
  MessageCircle, Package, ShieldCheck, Smartphone, ChevronRight,
} from "lucide-react"
import { useItems, useOwnerMessageConversations } from "@/hooks/use-items"
import { ITEM_CATEGORIES } from "@/constants"
import type { Item } from "@/types"
import { ErrorDiagnosticView } from "@/components/error-diagnostic-view"

type ItemFilter = "all" | "safe" | "lost"
const colors = {
  page: "#F2F4F6", ink: "#191F28", muted: "#596579", subtle: "#596579",
  blue: "#3182F6", red: "#F04438", green: "#00B06B", line: "#E5E8EB", white: "#FFFFFF",
}
const styles: { page: CSSProperties; content: CSSProperties; row: CSSProperties; card: CSSProperties; label: CSSProperties; count: CSSProperties; unit: CSSProperties; buttonReset: CSSProperties } = {
  page: { minHeight: "100dvh", width: "100%", backgroundColor: colors.page, color: colors.ink, paddingBottom: "calc(84px + env(safe-area-inset-bottom))", boxSizing: "border-box" as const, fontFamily: "Pretendard Variable, Pretendard, Inter, sans-serif", WebkitFontSmoothing: "antialiased" as const },
  content: { maxWidth: "480px", width: "100%", margin: "0 auto", boxSizing: "border-box" as const },
  row: { display: "flex", flexDirection: "row" as const, alignItems: "center", minWidth: 0 },
  card: { flex: 1, minWidth: 0, backgroundColor: colors.white, borderRadius: "20px", padding: "18px", boxSizing: "border-box" as const, boxShadow: "0 1px 3px rgba(0,0,0,0.025)" },
  label: { fontSize: "13px", fontWeight: 500, color: colors.muted },
  count: { fontSize: "28px", fontWeight: 800, lineHeight: 1, letterSpacing: "-0.04em", fontVariantNumeric: "tabular-nums" as const },
  unit: { fontSize: "15px", fontWeight: 600, color: colors.subtle, marginLeft: "3px" },
  buttonReset: { border: "none", cursor: "pointer", font: "inherit" },
}

function CategoryIcon({ category, size = 21 }: { category: string; size?: number }) {
  const value = category.toLowerCase()
  const Icon = /electronics|phone|tablet/.test(value) ? Smartphone
    : /bag|backpack/.test(value) ? Briefcase
    : /key/.test(value) ? Key
    : /wallet/.test(value) ? Wallet
    : /sports|bicycle/.test(value) ? Trophy
    : /umbrella/.test(value) ? Umbrella
    : /id_card|student/.test(value) ? CreditCard
    : Tag
  return <Icon aria-hidden="true" style={{ width: size, height: size, display: "block", flexShrink: 0 }} strokeWidth={1.8} />
}

function ItemThumbnail({ item, isDark }: { item: Item; isDark: boolean }) {
  const [failed, setFailed] = useState(false)
  return (
    <span style={{ width: 48, height: 48, borderRadius: 14, backgroundColor: isDark ? "#26262E" : "#EFF6FF", border: "1px solid rgba(229,232,235,.65)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, overflow: "hidden", color: isDark ? "#A9CEFF" : "#2563EB" }}>
      {item.imageUrl && !failed
        ? <img src={item.imageUrl} alt="" loading="lazy" onError={() => setFailed(true)} style={{ width: "100%", height: "100%", objectFit: "contain", padding: 4, boxSizing: "border-box" }} />
        : <CategoryIcon category={item.category} />}
    </span>
  )
}

function ItemRow({ item, isLast, isDark }: { item: Item; isLast: boolean; isDark: boolean }) {
  const lost = item.status === "lost"
  const category = ITEM_CATEGORIES.find((entry) => entry.value === item.category)?.label ?? item.category
  return (
    <div style={{ padding: "14px 16px", display: "flex", flexDirection: "row", alignItems: "center", justifyContent: "space-between", borderBottom: isLast ? "none" : "1px solid #F2F4F6", minWidth: 0, boxSizing: "border-box" }}>
      <Link href={`/items?item=${encodeURIComponent(item.id)}`} aria-label={`${item.name} 상세 보기`} style={{ ...styles.row, flex: 1, textDecoration: "none", color: "inherit", minWidth: 0 }}>
        <ItemThumbnail item={item} isDark={isDark} />
        <span style={{ flex: 1, marginLeft: 14, minWidth: 0, display: "block" }}>
          <span style={{ display: "block", fontSize: 15, fontWeight: 600, color: isDark ? "#F4F4F6" : "#1E293B", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{item.name}</span>
          <span style={{ display: "flex", flexDirection: "row", alignItems: "center", gap: 6, marginTop: 3, fontSize: 12.5, minWidth: 0 }}>
            <span style={{ color: colors.subtle, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{category}</span>
          </span>
        </span>
      </Link>
      <span style={{ display: "inline-flex", alignItems: "center", gap: 6, flexShrink: 0 }}>
        <span style={{ padding: "10px 10px", minHeight: 44, borderRadius: 8, backgroundColor: lost ? (isDark ? "rgba(240,68,56,.16)" : "#FFF0F0") : (isDark ? "#26262E" : "#F2F4F6"), color: lost ? "#F04438" : (isDark ? "#C4C4CC" : "#596579"), fontSize: 11.5, fontWeight: 750, whiteSpace: "nowrap" }}>{lost ? "분실 중" : "등록됨"}</span>
        <ChevronRight size={18} color="#AAB2BC" aria-hidden="true" />
      </span>
    </div>
  )
}

export default function DashboardHomePage() {
  const { data: items = [], isLoading, isError, error: itemsError, refetch } = useItems()
  const [showSkeleton, setShowSkeleton] = useState(false)
  useEffect(() => {
    if (!isLoading) { setShowSkeleton(false); return }
    const timer = window.setTimeout(() => setShowSkeleton(true), 150)
    return () => window.clearTimeout(timer)
  }, [isLoading])
  const { data: conversations = [] } = useOwnerMessageConversations()
  const [filter, setFilter] = useState<ItemFilter>("all")
  const { resolvedTheme } = useTheme()
  const isDark = resolvedTheme === "dark"
  const { data: notifications = [] } = useNotifications()
  const notificationUnread = notifications.filter((notification) => !notification.read).length

  const unreadCount = conversations.reduce((sum, conversation) => sum + conversation.unreadCount, 0)
  const lostCount = items.filter((item) => item.status === "lost").length
  const safeCount = items.length - lostCount
  const alertCount = lostCount + unreadCount
  const visibleItems = items.filter((item) => filter === "all" || (filter === "lost" ? item.status === "lost" : item.status !== "lost")).sort((a, b) => Number(b.status === "lost") - Number(a.status === "lost") || b.createdAt.localeCompare(a.createdAt))
  const homeItems = visibleItems.slice(0, 3)



  return (
    <div style={{ ...styles.page, backgroundColor: isDark ? "#101013" : colors.page, color: isDark ? "#F4F4F6" : colors.ink }}>
      <style>{`@keyframes safetagShimmer{0%{background-position:100% 0}100%{background-position:-100% 0}}`}</style>
      <div style={styles.content}>
        <header style={{ position: "sticky", top: 0, zIndex: 30, minHeight: 56, padding: "calc(10px + env(safe-area-inset-top)) 24px 8px", backgroundColor: isDark ? "rgba(16,16,19,.9)" : "rgba(242,244,246,.94)", backdropFilter: "blur(12px)", display: "flex", flexDirection: "row", alignItems: "center", justifyContent: "space-between", boxSizing: "border-box" }}>
          <div aria-label="SafeTag" style={{ display: "flex", flexDirection: "row", alignItems: "center", gap: 7, minWidth: 0 }}>
            <img src="/safetag-logo.png" alt="" width={24} height={24} style={{ width: 24, height: 24, objectFit: "contain", display: "block", flexShrink: 0 }}  loading="lazy" onError={(event) => { event.currentTarget.style.visibility = "hidden"; }}/>
            <span style={{ color: isDark ? "#F4F4F6" : "#191F28", fontSize: 19, fontWeight: 800, letterSpacing: "-0.03em", lineHeight: 1 }}>SafeTag</span>
          </div>
          <div style={{ display: "flex", flexDirection: "row", alignItems: "center", gap: 8 }}>
            <Link href="/activity" aria-label={`알림 모음${notificationUnread ? `, 읽지 않은 알림 ${notificationUnread}건` : ""}`} style={{ ...styles.buttonReset, width: 44, height: 44, borderRadius: 9999, backgroundColor: isDark ? "#1C1C22" : "#FFFFFF", color: isDark ? "#F4F4F6" : colors.ink, display: "flex", alignItems: "center", justifyContent: "center", position: "relative", cursor: "pointer", boxShadow: "0 1px 3px rgba(0,0,0,.06)" }}>
              <Bell style={{ width: 18, height: 18, display: "block" }} />
              {(notificationUnread + unreadCount) > 0 && <span style={{ minWidth: 16, height: 16, padding: "0 4px", borderRadius: 9999, backgroundColor: "#F04452", color: "#FFFFFF", position: "absolute", top: -2, right: -2, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 9, fontWeight: 800 }}>{notificationUnread + unreadCount > 99 ? "99+" : notificationUnread + unreadCount}</span>}
            </Link>
          </div>
        </header>

        <section aria-label="소지품 상태 요약" style={{ padding: "6px 20px 0" }}>
{showSkeleton ? <div aria-label="소지품 상태 불러오는 중" style={{height:104,borderRadius:20,backgroundColor:isDark?"#1C1C22":"#FFFFFF",padding:18,boxSizing:"border-box",display:"flex",alignItems:"center",gap:14,overflow:"hidden"}}><style>{`@keyframes safetagShimmer{0%{background-position:100% 0}100%{background-position:-100% 0}}`}</style><div style={{flex:1,display:"flex",flexDirection:"column",gap:10}}><span style={{width:"42%",height:10,borderRadius:6,background:isDark?"linear-gradient(90deg,#1C1C22 25%,#26262E 50%,#1C1C22 75%)":"linear-gradient(90deg,#EAECEF 25%,#F5F6F8 50%,#EAECEF 75%)",backgroundSize:"200% 100%",animation:"safetagShimmer 1.35s ease-in-out infinite"}}/><span style={{width:"88%",height:16,borderRadius:7,background:isDark?"linear-gradient(90deg,#1C1C22 25%,#26262E 50%,#1C1C22 75%)":"linear-gradient(90deg,#EAECEF 25%,#F5F6F8 50%,#EAECEF 75%)",backgroundSize:"200% 100%",animation:"safetagShimmer 1.35s ease-in-out infinite"}}/><span style={{width:"58%",height:12,borderRadius:7,background:isDark?"linear-gradient(90deg,#1C1C22 25%,#26262E 50%,#1C1C22 75%)":"linear-gradient(90deg,#EAECEF 25%,#F5F6F8 50%,#EAECEF 75%)",backgroundSize:"200% 100%",animation:"safetagShimmer 1.35s ease-in-out infinite"}}/></div><span style={{width:68,height:68,borderRadius:9999,background:isDark?"#26262E":"#EAECEF",flexShrink:0}}/></div> :           <div style={{ position: "relative", overflow: "hidden", display: "flex", flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12, width: "100%", minHeight: 0, padding: "20px 20px", border: lostCount > 0 ? "1.5px solid #F04438" : (isDark ? "1px solid rgba(104,153,225,.12)" : "1px solid #FFFFFF"), borderRadius: "22px", boxSizing: "border-box", background: lostCount > 0 ? "#FFECEC" : (isDark ? "#1A2234" : "#FFFFFF"), boxShadow: isDark ? "0 8px 24px rgba(0,0,0,.12)" : "0 8px 24px rgba(49,130,246,.08)" }}>
            <div aria-hidden="true" style={{ position: "absolute", width: 150, height: 150, borderRadius: 9999, right: -46, top: -88, background: isDark ? "rgba(49,130,246,.10)" : "rgba(49,130,246,.055)" }} />
            <div style={{ position: "relative", zIndex: 1, flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.04em", color: "#3182F6", marginBottom: 8 }}>MY ITEMS</div>
              <h2 style={{ margin: 0, fontSize: 18, fontWeight: 800, lineHeight: 1.38, letterSpacing: "-0.025em", color: lostCount > 0 ? "#F04438" : (isDark ? "#F4F4F6" : "#191F28"), wordBreak: "keep-all", flex: 1, minWidth: 0, paddingRight: 12 }}>{isLoading ? "" : "등록된 소지품 " + items.length + "개"}</h2>
              <div style={{ display: "flex", flexDirection: "row", alignItems: "center", gap: 8, marginTop: 13, flexWrap: "wrap" }}>
                <span style={{ display: "inline-flex", alignItems: "center", gap: 6, height: 24, padding: "0 8px", borderRadius: 6, backgroundColor: isDark ? "#26262E" : "#F2F4F6", color: isDark ? "#C4C4CC" : "#596579", fontSize: 12, fontWeight: 700 }}>등록됨 {isLoading ? "—" : safeCount}</span>
                {lostCount > 0 && <span style={{ display: "inline-flex", alignItems: "center", gap: 6, height: 24, padding: "0 8px", borderRadius: 6, backgroundColor: "#FFECEC", color: "#F04438", fontSize: 12, fontWeight: 700 }}>분실 중 {lostCount}</span>}
              </div>
            </div>
            <div aria-hidden="true" style={{ position: "relative", zIndex: 1, width: 88, height: 88, borderRadius: 9999, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, backgroundColor: isDark ? "rgba(49,130,246,.10)" : "rgba(49,130,246,.055)" }}>
              <div style={{ width: 68, height: 68, borderRadius: 9999, display: "flex", alignItems: "center", justifyContent: "center", backgroundColor: isDark ? "rgba(49,130,246,.16)" : "rgba(49,130,246,.08)" }}>
                <div style={{ width: 48, height: 48, borderRadius: 16, display: "flex", alignItems: "center", justifyContent: "center", backgroundColor: isDark ? "#243B5B" : "#FFFFFF", color: "#3182F6", boxShadow: "0 4px 12px rgba(49,130,246,.10)" }}>
                  <ShieldCheck size={26} strokeWidth={2} />
                </div>
              </div>
            </div>
          </div>}
          <Link href="/items" aria-label="분실 신고할 물건 선택" style={{ marginTop: 12, minHeight: 48, padding: "12px 16px", boxSizing: "border-box", borderRadius: 14, border: "1px solid " + (isDark ? "#3A3A46" : "#D7E2F0"), backgroundColor: isDark ? "#1C1C22" : "#FFFFFF", color: isDark ? "#DCE8F8" : "#175CD3", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, textDecoration: "none", fontSize: 13, fontWeight: 700 }}><span>물건을 잃어버렸나요?</span><span>분실 신고할 물건 선택 <ChevronRight size={16} aria-hidden="true" /></span></Link>
<Link href="/qr-order" style={{ display:"inline-flex", minHeight:44, alignItems:"center", marginTop:6, padding:"0 4px", color:isDark?"#A9C7F5":"#175CD3", fontSize:12, fontWeight:650, textDecoration:"none" }}>실물 SafeTag QR 스티커 주문하기 →</Link>
          {(unreadCount > 0 || lostCount > 0) && (
            <Link href={lostCount > 0 ? "/items" : "/messages"} style={{ marginTop: 12, backgroundColor: colors.ink, color: colors.white, borderRadius: 16, padding: "14px 16px", display: "flex", flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10, cursor: "pointer", textDecoration: "none", boxShadow: "0 4px 12px rgba(25,31,40,.12)" }}>
              <span style={{ display: "flex", flexDirection: "row", alignItems: "center", gap: 10, minWidth: 0 }}>
                <span style={{ width: 8, height: 8, borderRadius: 9999, backgroundColor: colors.red, flexShrink: 0 }} />
                <span style={{ fontSize: 14, fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{lostCount > 0 ? "분실 중인 물건 " + lostCount + "개가 있어요" : "새 습득 메시지 " + unreadCount + "건 도착"}</span>
              </span>
              <span style={{ fontSize: 13, fontWeight: 700, color: colors.blue, flexShrink: 0 }}>확인하기 &gt;</span>
            </Link>
          )}
        </section>

        <section aria-label="최근 소지품" style={{ padding: "26px 20px 24px" }}>
          <div style={{ display: "flex", flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 12, gap: 8 }}>
            <h1 style={{ fontSize: 18, fontWeight: 700, color: colors.ink, letterSpacing: "-.025em", margin: 0, whiteSpace: "nowrap" }}>최근 소지품</h1>
            <Link href="/items" aria-label="내 물건 전체 보기" style={{display:"inline-flex",alignItems:"center",justifyContent:"center",height:44,padding:"0 12px",borderRadius:10,backgroundColor:isDark?"#243B5B":"#E8F3FF",color:"#3182F6",textDecoration:"none",flexShrink:0,fontSize:12,fontWeight:700}}>전체 보기 ›</Link>
            <div role="group" aria-label="소지품 필터" style={{ display: "flex", flexDirection: "row", backgroundColor: isDark ? "#26262E" : "#E5E8EB", padding: 3, borderRadius: 10, gap: 2, flexShrink: 0 }}>
              {([["all", "전체"], ["safe", "등록됨"], ["lost", "분실 중"]] as const).map(([value, label]) => {
                const active = filter === value
                return <button key={value} type="button" aria-pressed={active} onClick={() => setFilter(value)} style={{ ...styles.buttonReset, padding: "10px 10px", minHeight: 44, borderRadius: 8, backgroundColor: active ? (isDark ? "#1C1C22" : colors.white) : "transparent", color: active ? (isDark ? "#F4F4F6" : colors.ink) : (isDark ? "#9E9EA8" : colors.muted), boxShadow: active ? "0 1px 2px rgba(0,0,0,.06)" : "none", fontSize: 12, fontWeight: 600, whiteSpace: "nowrap" }}>{label}</button>
              })}
            </div>
          </div>

          {isError ? (
            <ErrorDiagnosticView error={itemsError} onRetry={() => void refetch()} />
          ) : showSkeleton ? (
            <div aria-label="소지품 불러오는 중" style={{ backgroundColor: isDark ? "#1C1C22" : colors.white, borderRadius: 20, overflow: "hidden" }}>
              {[0, 1, 2].map((n) => <div key={n} style={{ padding: "14px 16px", display: "flex", flexDirection: "row", alignItems: "center", gap: 14, borderBottom: n === 2 ? "none" : "1px solid #F2F4F6" }}>
                <span style={{ width: 48, height: 48, borderRadius: 14, background: isDark ? "linear-gradient(90deg,#1C1C22 25%,#26262E 50%,#1C1C22 75%)" : "linear-gradient(90deg,#EAECEF 25%,#F5F6F8 50%,#EAECEF 75%)", backgroundSize: "200% 100%", animation: "safetagShimmer 1.35s ease-in-out infinite", flexShrink: 0 }} />
                <span style={{ flex: 1, minWidth: 0 }}><span style={{ display: "block", width: "65%", height: 14, borderRadius: 7, background: isDark ? "linear-gradient(90deg,#1C1C22 25%,#26262E 50%,#1C1C22 75%)" : "linear-gradient(90deg,#EAECEF 25%,#F5F6F8 50%,#EAECEF 75%)", backgroundSize: "200% 100%", animation: "safetagShimmer 1.35s ease-in-out infinite" }} /><span style={{ display: "block", width: "36%", height: 11, marginTop: 8, borderRadius: 6, backgroundColor: "#E9EDF1" }} /></span>
                <span style={{ width: 44, height: 44, borderRadius: 10, backgroundColor: "#E9EDF1", flexShrink: 0 }} />
              </div>)}
            </div>
          ) : visibleItems.length === 0 ? (
            <div style={{ backgroundColor: colors.white, borderRadius: 22, padding: "48px 24px", textAlign: "center", display: "flex", flexDirection: "column", alignItems: "center", boxSizing: "border-box" }}>
              <div style={{ width: 48, height: 48, borderRadius: 16, backgroundColor: colors.page, color: colors.subtle, display: "flex", alignItems: "center", justifyContent: "center", marginBottom: 14 }}>
                <Package style={{ width: 24, height: 24, display: "block" }} />
              </div>
              <h2 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: colors.ink }}>{items.length === 0 ? "등록된 소지품이 없어요" : "해당하는 소지품이 없어요"}</h2>
              <p style={{ margin: "4px 0 0", fontSize: 13, color: colors.subtle }}>{items.length === 0 ? "하단 중앙 + 버튼으로 첫 소지품을 등록해 보세요" : "선택한 조건에 맞는 소지품이 없습니다."}</p>
              {items.length > 0 && <button type="button" onClick={() => setFilter("all")} style={{ ...styles.buttonReset, marginTop: 12, padding: "8px 16px", minHeight: 44, borderRadius: 10, backgroundColor: "#EDF4FF", color: "#3182F6", fontSize: 13.5, fontWeight: 700 }}>필터 초기화</button>}
            </div>
          ) : (
            <div style={{ backgroundColor: colors.white, borderRadius: 22, overflow: "hidden", boxShadow: "0 1px 3px rgba(0,0,0,.025)" }}>
              {homeItems.map((item, index) => <ItemRow key={item.id} item={item} isLast={index === homeItems.length - 1} isDark={isDark} />)}
            </div>
          )}
        </section>
      </div>
      <MobileNav />
    </div>
  )
}
