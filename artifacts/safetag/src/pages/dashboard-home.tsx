import { useState, type CSSProperties } from "react"
import { Link } from "wouter"
import {
  Bell, BriefcaseBusiness, ChevronRight, Headphones, KeyRound, Laptop,
  MessageCircle, Package, Plus, QrCode, Settings, Smartphone, Watch, Wallet,
} from "lucide-react"
import { useItems, useOwnerMessageConversations, useUpdateItemStatus } from "@/hooks/use-items"
import { ITEM_CATEGORIES } from "@/constants"
import type { Item } from "@/types"

type ItemFilter = "all" | "safe" | "lost"
const colors = {
  page: "#F2F4F6", ink: "#191F28", muted: "#6B7684", subtle: "#8B95A1",
  blue: "#3182F6", red: "#F04452", green: "#00B06B", line: "#E5E8EB", white: "#FFFFFF",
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
    : /bag|backpack/.test(value) ? BriefcaseBusiness
    : /key/.test(value) ? KeyRound
    : /wallet/.test(value) ? Wallet
    : /bicycle|sports|watch/.test(value) ? Watch
    : /clothing|fashion/.test(value) ? Package
    : /accessor/.test(value) ? Headphones
    : /laptop|computer/.test(value) ? Laptop
    : Package
  return <Icon aria-hidden="true" style={{ width: size, height: size, display: "block", flexShrink: 0 }} strokeWidth={1.8} />
}

function ItemThumbnail({ item }: { item: Item }) {
  const [failed, setFailed] = useState(false)
  return (
    <span style={{ width: 48, height: 48, borderRadius: 14, backgroundColor: colors.page, border: "1px solid rgba(229,232,235,.65)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, overflow: "hidden", color: "#4E5968" }}>
      {item.imageUrl && !failed
        ? <img src={item.imageUrl} alt="" loading="lazy" onError={() => setFailed(true)} style={{ width: "100%", height: "100%", objectFit: "contain", padding: 4, boxSizing: "border-box" }} />
        : <CategoryIcon category={item.category} />}
    </span>
  )
}

function ItemRow({ item, isLast, onToggleLost, isUpdating }: { item: Item; isLast: boolean; onToggleLost: (item: Item) => void; isUpdating: boolean }) {
  const lost = item.status === "lost"
  const category = ITEM_CATEGORIES.find((entry) => entry.value === item.category)?.label ?? item.category
  return (
    <div style={{ padding: "14px 16px", display: "flex", flexDirection: "row", alignItems: "center", justifyContent: "space-between", borderBottom: isLast ? "none" : "1px solid #F2F4F6", minWidth: 0, boxSizing: "border-box" }}>
      <Link href={`/dashboard/items?edit=${encodeURIComponent(item.id)}`} aria-label={`${item.name} 상세 보기`} style={{ ...styles.row, flex: 1, textDecoration: "none", color: "inherit", minWidth: 0 }}>
        <ItemThumbnail item={item} />
        <span style={{ flex: 1, marginLeft: 14, minWidth: 0, display: "block" }}>
          <span style={{ display: "block", fontSize: 15, fontWeight: 700, color: colors.ink, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{item.name}</span>
          <span style={{ display: "flex", flexDirection: "row", alignItems: "center", gap: 6, marginTop: 3, fontSize: 12.5, minWidth: 0 }}>
            <span style={{ color: colors.subtle, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{category}</span>
            <span style={{ color: "#B0B8C1", flexShrink: 0 }}>·</span>
            <span style={{ color: lost ? colors.red : colors.green, fontWeight: lost ? 700 : 600, whiteSpace: "nowrap", flexShrink: 0 }}>{lost ? "분실 중" : "보호 중"}</span>
          </span>
        </span>
      </Link>
      <div style={{ display: "flex", flexDirection: "row", alignItems: "center", gap: 7, marginLeft: 8, flexShrink: 0 }}>
        <button type="button" disabled={isUpdating} onClick={() => onToggleLost(item)} aria-label={lost ? "분실 신고 해제" : "분실 신고"} title={lost ? "분실 신고 해제" : "분실 신고"} style={{ ...styles.buttonReset, width: 32, height: 32, borderRadius: 10, backgroundColor: lost ? "#FFF0F1" : "#F2F4F6", color: lost ? colors.red : "#6B7684", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 11, fontWeight: 700, opacity: isUpdating ? .5 : 1 }}>
          {lost ? "해제" : "분실"}
        </button>
        <Link href={`/dashboard/items?item=${encodeURIComponent(item.id)}&view=qr`} aria-label={`${item.name} QR 코드 보기`} style={{ width: 36, height: 36, borderRadius: 10, backgroundColor: colors.page, color: colors.ink, display: "flex", alignItems: "center", justifyContent: "center", textDecoration: "none", flexShrink: 0 }}>
          <QrCode style={{ width: 18, height: 18, display: "block" }} strokeWidth={1.9} />
        </Link>
        <Link href={`/dashboard/items?edit=${encodeURIComponent(item.id)}`} aria-label={`${item.name} 상세`} style={{ color: "#B0B8C1", display: "flex", alignItems: "center", justifyContent: "center", width: 12, height: 36 }}>
          <ChevronRight style={{ width: 17, height: 17, display: "block" }} />
        </Link>
      </div>
    </div>
  )
}

function NativeBottomNav({ unreadCount }: { unreadCount: number }) {
  const tabs = [
    { href: "/dashboard", label: "내 소지품", Icon: Package, active: true },
    { href: "/dashboard/messages", label: "메시지", Icon: MessageCircle, active: false },
    { href: "/dashboard/settings", label: "마이페이지", Icon: Settings, active: false },
  ]
  return (
    <nav aria-label="주요 메뉴" style={{ position: "fixed", bottom: 0, left: 0, right: 0, zIndex: 50, backgroundColor: "rgba(255,255,255,.96)", borderTop: "1px solid #E5E8EB", paddingBottom: "env(safe-area-inset-bottom)", boxSizing: "border-box" }}>
      <div style={{ ...styles.content, height: 58, display: "flex", flexDirection: "row", alignItems: "center", justifyContent: "space-around" }}>
        {tabs.map(({ href, label, Icon, active }) => (
          <Link key={href} href={href} aria-current={active ? "page" : undefined} style={{ flex: 1, height: "100%", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 4, background: "none", border: "none", cursor: "pointer", color: active ? colors.ink : colors.subtle, textDecoration: "none", minWidth: 0 }}>
            <span style={{ width: 22, height: 22, display: "block", position: "relative", flexShrink: 0 }}>
              <Icon style={{ width: 22, height: 22, display: "block" }} strokeWidth={active ? 2.2 : 1.75} />
              {href === "/dashboard/messages" && unreadCount > 0 && <span style={{ position: "absolute", top: -5, right: -9, minWidth: 16, height: 16, padding: "0 4px", borderRadius: 9999, backgroundColor: colors.red, color: colors.white, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 9, fontWeight: 700, boxSizing: "border-box" }}>{unreadCount > 99 ? "99+" : unreadCount}</span>}
            </span>
            <span style={{ fontSize: 11, fontWeight: active ? 700 : 500, lineHeight: 1 }}>{label}</span>
          </Link>
        ))}
      </div>
    </nav>
  )
}

export default function DashboardHomePage() {
  const { data: items = [], isLoading, isError, refetch } = useItems()
  const { data: conversations = [] } = useOwnerMessageConversations()
  const updateStatus = useUpdateItemStatus()
  const [filter, setFilter] = useState<ItemFilter>("all")
  const [permission, setPermission] = useState<NotificationPermission | "unsupported">(() => typeof window === "undefined" || !("Notification" in window) ? "unsupported" : window.Notification.permission)
  const [permissionBusy, setPermissionBusy] = useState(false)
  const unreadCount = conversations.reduce((sum, conversation) => sum + conversation.unreadCount, 0)
  const lostCount = items.filter((item) => item.status === "lost").length
  const safeCount = items.length - lostCount
  const alertCount = lostCount + unreadCount
  const visibleItems = items.filter((item) => filter === "all" || (filter === "lost" ? item.status === "lost" : item.status !== "lost"))

  const requestPermission = async () => {
    if (typeof window === "undefined" || !("Notification" in window)) { setPermission("unsupported"); return }
    setPermissionBusy(true)
    try { setPermission(await window.Notification.requestPermission()) } finally { setPermissionBusy(false) }
  }
  const toggleLost = (item: Item) => updateStatus.mutate({ id: item.id, status: item.status === "lost" ? "active" : "lost" })

  return (
    <div style={styles.page}>
      <div style={styles.content}>
        <header style={{ position: "sticky", top: 0, zIndex: 30, height: 56, padding: "0 20px", backgroundColor: "rgba(242,244,246,.94)", backdropFilter: "blur(12px)", display: "flex", flexDirection: "row", alignItems: "center", justifyContent: "space-between", boxSizing: "border-box" }}>
          <div aria-label="SafeTag" style={{ width: 112, height: 36, padding: "3px 7px", borderRadius: 9, backgroundColor: "#FFFFFF", display: "flex", alignItems: "center", justifyContent: "center", boxSizing: "border-box", flexShrink: 0 }}>
            <img src="/safetag-logo.png" alt="SafeTag" style={{ width: "100%", height: "100%", objectFit: "contain", display: "block" }} />
          </div>
          <div style={{ display: "flex", flexDirection: "row", alignItems: "center", gap: 8 }}>
            {permission !== "granted" && permission !== "unsupported" && (
              <button type="button" onClick={() => void requestPermission()} disabled={permissionBusy} aria-label="알림 권한 허용" style={{ ...styles.buttonReset, width: 36, height: 36, borderRadius: 9999, backgroundColor: colors.white, display: "flex", alignItems: "center", justifyContent: "center", position: "relative", cursor: "pointer", boxShadow: "0 1px 3px rgba(0,0,0,.06)", opacity: permissionBusy ? .6 : 1 }}>
                <Bell style={{ width: 18, height: 18, display: "block" }} />
                <span style={{ width: 8, height: 8, borderRadius: 9999, backgroundColor: colors.red, position: "absolute", top: 7, right: 8 }} />
              </button>
            )}
            <Link href="/dashboard/register" style={{ height: 36, padding: "0 14px", borderRadius: 9999, backgroundColor: colors.ink, color: colors.white, fontSize: 13, fontWeight: 600, display: "flex", flexDirection: "row", alignItems: "center", gap: 4, cursor: "pointer", textDecoration: "none", boxSizing: "border-box" }}>
              <Plus style={{ width: 16, height: 16, display: "block" }} strokeWidth={2.2} /> 등록
            </Link>
          </div>
        </header>

        <section aria-label="소지품 상태 요약" style={{ padding: "6px 20px 0" }}>
          <div style={{ display: "flex", flexDirection: "row", gap: 12, width: "100%" }}>
            <div style={styles.card}>
              <div style={{ ...styles.row, justifyContent: "space-between", gap: 6 }}>
                <span style={styles.label}>보호 중인 소지품</span><span style={{ width: 7, height: 7, borderRadius: 9999, backgroundColor: "#00C471", flexShrink: 0 }} />
              </div>
              <div style={{ marginTop: 10, display: "flex", flexDirection: "row", alignItems: "baseline" }}>
                <span style={styles.count}>{isLoading ? "—" : safeCount}</span><span style={styles.unit}>개</span>
              </div>
            </div>
            <div style={styles.card}>
              <div style={{ ...styles.row, justifyContent: "space-between", gap: 6 }}>
                <span style={styles.label}>분실 · 새 알림</span><span style={{ width: 7, height: 7, borderRadius: 9999, backgroundColor: alertCount > 0 ? colors.red : "#B0B8C1", flexShrink: 0 }} />
              </div>
              <div style={{ marginTop: 10, display: "flex", flexDirection: "row", alignItems: "baseline" }}>
                <span style={{ ...styles.count, color: alertCount > 0 ? colors.red : colors.ink }}>{isLoading ? "—" : alertCount}</span><span style={styles.unit}>건</span>
              </div>
            </div>
          </div>
          {unreadCount > 0 && (
            <Link href="/dashboard/messages" style={{ marginTop: 12, backgroundColor: colors.ink, color: colors.white, borderRadius: 16, padding: "14px 16px", display: "flex", flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10, cursor: "pointer", textDecoration: "none", boxShadow: "0 4px 12px rgba(25,31,40,.12)" }}>
              <span style={{ display: "flex", flexDirection: "row", alignItems: "center", gap: 10, minWidth: 0 }}>
                <span style={{ width: 8, height: 8, borderRadius: 9999, backgroundColor: colors.red, flexShrink: 0 }} />
                <span style={{ fontSize: 14, fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>새 습득 메시지 {unreadCount}건 도착</span>
              </span>
              <span style={{ fontSize: 13, fontWeight: 700, color: colors.blue, flexShrink: 0 }}>확인하기 &gt;</span>
            </Link>
          )}
        </section>

        <section aria-label="내 소지품 목록" style={{ padding: "26px 20px 24px" }}>
          <div style={{ display: "flex", flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 12, gap: 8 }}>
            <Link href="/dashboard/items" aria-label="내 소지품 전체보기" style={{ display: "flex", flexDirection: "row", alignItems: "center", gap: 4, cursor: "pointer", textDecoration: "none", color: colors.ink }}><h1 style={{ fontSize: 18, fontWeight: 700, color: colors.ink, letterSpacing: "-.025em", margin: 0, whiteSpace: "nowrap" }}>내 소지품</h1><ChevronRight style={{ width: 18, height: 18, color: colors.subtle }} /></Link>
            <div role="group" aria-label="소지품 필터" style={{ display: "flex", flexDirection: "row", backgroundColor: "#E5E8EB", padding: 3, borderRadius: 10, gap: 2, flexShrink: 0 }}>
              {([["all", "전체"], ["safe", "보호 중"], ["lost", "분실"]] as const).map(([value, label]) => {
                const active = filter === value
                return <button key={value} type="button" aria-pressed={active} onClick={() => setFilter(value)} style={{ ...styles.buttonReset, padding: "6px 9px", borderRadius: 8, backgroundColor: active ? colors.white : "transparent", color: active ? colors.ink : colors.muted, boxShadow: active ? "0 1px 2px rgba(0,0,0,.06)" : "none", fontSize: 12, fontWeight: 600, whiteSpace: "nowrap" }}>{label}</button>
              })}
            </div>
          </div>

          {isError ? (
            <div style={{ backgroundColor: colors.white, borderRadius: 22, padding: 24, textAlign: "center" }}>
              <p style={{ margin: 0, color: "#4E5968", fontSize: 14 }}>소지품을 불러오지 못했습니다.</p>
              <button type="button" onClick={() => void refetch()} style={{ ...styles.buttonReset, marginTop: 12, padding: "10px 16px", borderRadius: 12, backgroundColor: colors.blue, color: colors.white, fontSize: 13, fontWeight: 600 }}>다시 시도</button>
            </div>
          ) : isLoading ? (
            <div aria-label="소지품 불러오는 중" style={{ backgroundColor: colors.white, borderRadius: 22, overflow: "hidden" }}>
              {[0, 1, 2].map((n) => <div key={n} style={{ padding: "14px 16px", display: "flex", flexDirection: "row", alignItems: "center", gap: 14, borderBottom: n === 2 ? "none" : "1px solid #F2F4F6" }}>
                <span style={{ width: 48, height: 48, borderRadius: 14, backgroundColor: "#E9EDF1", flexShrink: 0 }} />
                <span style={{ flex: 1, minWidth: 0 }}><span style={{ display: "block", width: "65%", height: 14, borderRadius: 7, backgroundColor: "#E9EDF1" }} /><span style={{ display: "block", width: "36%", height: 11, marginTop: 8, borderRadius: 6, backgroundColor: "#E9EDF1" }} /></span>
                <span style={{ width: 36, height: 36, borderRadius: 10, backgroundColor: "#E9EDF1", flexShrink: 0 }} />
              </div>)}
            </div>
          ) : visibleItems.length === 0 ? (
            <div style={{ backgroundColor: colors.white, borderRadius: 22, padding: "48px 24px", textAlign: "center", display: "flex", flexDirection: "column", alignItems: "center", boxSizing: "border-box" }}>
              <div style={{ width: 48, height: 48, borderRadius: 16, backgroundColor: colors.page, color: colors.subtle, display: "flex", alignItems: "center", justifyContent: "center", marginBottom: 14 }}>
                <Package style={{ width: 24, height: 24, display: "block" }} />
              </div>
              <h2 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: colors.ink }}>{items.length === 0 ? "등록된 소지품이 없어요" : "해당하는 소지품이 없어요"}</h2>
              <p style={{ margin: "4px 0 0", fontSize: 13, color: colors.subtle }}>{items.length === 0 ? "우측 상단 + 등록 버튼을 눌러 첫 소지품을 연결해 보세요" : "다른 필터를 선택해 보세요"}</p>
            </div>
          ) : (
            <div style={{ backgroundColor: colors.white, borderRadius: 22, overflow: "hidden", boxShadow: "0 1px 3px rgba(0,0,0,.025)" }}>
              {visibleItems.map((item, index) => <ItemRow key={item.id} item={item} isLast={index === visibleItems.length - 1} onToggleLost={toggleLost} isUpdating={updateStatus.isPending} />)}
            </div>
          )}
        </section>
      </div>
      <NativeBottomNav unreadCount={unreadCount} />
    </div>
  )
}
