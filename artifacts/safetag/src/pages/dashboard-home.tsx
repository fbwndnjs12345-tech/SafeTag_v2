import { useMemo, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { Link, useLocation } from "wouter"
import { Bell, ChevronRight, MapPin, MessageCircle, PackagePlus, QrCode, ScanLine } from "lucide-react"
import { useTheme } from "next-themes"
import { useItems, useOwnerMessageConversations } from "@/hooks/use-items"
import { useNotifications } from "@/hooks/use-notifications"
import { useLanguage } from "@/lib/language"
import { ItemThumb } from "@/components/ui/item-thumb"
import { getHomeActivity } from "@/lib/home-activity"
import { getItemState } from "@/lib/item-state"
import { fetchItemScans } from "@/lib/scans"

function formatActivityDate(value: string) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ""
  return new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }).format(date)
}

export default function DashboardHomePage() {
  const { t } = useLanguage()
  const { resolvedTheme } = useTheme()
  const isDark = resolvedTheme === "dark"
  const [, navigate] = useLocation()
  const { data: items = [], isLoading, isError, refetch } = useItems()
  const { data: notifications = [], isLoading: notificationsLoading } = useNotifications()
  const { data: conversations = [] } = useOwnerMessageConversations()
  const [selectionOpen, setSelectionOpen] = useState(false)
  const lostItems = items.filter((item) => getItemState(item, [], conversations) === "lost")
  const primaryLostItem = lostItems[0]
  const { data: lostScans = [] } = useQuery({ queryKey: ["home-lost-scans", primaryLostItem?.id], queryFn: () => fetchItemScans(primaryLostItem!.id), enabled: !!primaryLostItem, staleTime: 30000 })
  const unreadCount = notifications.filter((notification) => !notification.read).length
  const unreadReports = conversations.reduce((total, conversation) => total + conversation.unreadCount, 0)
  const notificationPermission = typeof Notification === "undefined" ? "unsupported" : Notification.permission
  const todayTasks = [
    ...(unreadReports > 0 ? [{ label: `${t("확인하지 않은 제보")} ${unreadReports}${t("건")}`, href: "/messages" }] : []),
    ...(notificationPermission !== "granted" ? [{ label: t("알림이 꺼져 있어요"), href: "/settings" }] : []),
  ]
  const checklistItems = [
    ...(items.length === 0 ? [{ label: t("첫 소지품 등록"), href: "/register?mode=create" }] : []),
    ...(notificationPermission !== "granted" ? [{ label: t("알림 켜기"), href: "/settings" }] : []),
  ]
  const activity = useMemo(() => getHomeActivity(notifications, new Set(items.map((item) => item.id))), [notifications, items])
  const lastLostActivity = primaryLostItem ? notifications.find((entry) => entry.itemId === primaryLostItem.id) : undefined
  const smartstoreUrl = import.meta.env.VITE_SMARTSTORE_PRODUCT_URL as string | undefined
  const smartstoreHref = useMemo(() => {
    if (!smartstoreUrl) return null
    try {
      const url = new URL(smartstoreUrl)
      url.searchParams.set("utm_source", "safetag")
      url.searchParams.set("utm_medium", "dashboard")
      url.searchParams.set("utm_campaign", "sticker_banner")
      return url.toString()
    } catch { return null }
  }, [smartstoreUrl])
  const surface = isDark ? "bg-card border-border text-card-foreground" : "bg-white border-border text-foreground"

  return <div className="min-h-dvh bg-background pb-[calc(116px+env(safe-area-inset-bottom))] text-foreground">
    <div className="mx-auto w-full max-w-[480px] px-5">
      <header className="sticky top-0 z-30 -mx-5 flex min-h-16 items-center justify-between border-b border-border/60 bg-background/95 px-5 pt-[env(safe-area-inset-top)] backdrop-blur">
        <div className="flex items-center gap-2"><img src="/safetag-logo.png" alt="" width={26} height={26} className="object-contain" onError={(event) => { event.currentTarget.style.visibility = "hidden" }} /><strong className="text-lg tracking-tight">SafeTag</strong></div>
        <Link href="/activity" aria-label={t("알림")} className="relative flex h-11 w-11 items-center justify-center rounded-full border border-border bg-card text-foreground"><Bell size={19}/>{unreadCount > 0 && <span className="absolute right-1 top-1 min-w-4 rounded-full bg-destructive px-1 text-center text-[10px] font-bold leading-4 text-destructive-foreground">{unreadCount > 99 ? "99+" : unreadCount}</span>}</Link>
      </header>

      <main className="space-y-4 pt-4">
        {isError ? <section role="alert" className="rounded-2xl border border-destructive/30 bg-card p-5"><p className="text-sm">{t("소지품 정보를 불러오지 못했습니다.")}</p><button type="button" onClick={() => void refetch()} className="mt-3 min-h-11 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground">{t("다시 시도")}</button></section> : lostItems.length > 0 ? <section className="rounded-2xl border border-orange-300/60 bg-orange-50 p-4 text-slate-900 dark:border-orange-900 dark:bg-orange-950 dark:text-orange-50">
          <Link href={`/items?item=${encodeURIComponent(lostItems[0].id)}`} className="flex items-center gap-3 text-inherit"><ItemThumb imageUrl={lostItems[0].imageUrl} category={lostItems[0].category} size={52}/><span className="min-w-0 flex-1"><span className="block text-xs font-semibold text-orange-700 dark:text-orange-300">{t("분실 중인 물건")}</span><strong className="block truncate text-lg">{lostItems[0].name}</strong><span className="mt-1 block text-xs">{t("스캔 {count}회").replace("{count}", String(lostScans.length))} · {lastLostActivity ? `${t("마지막 활동")} ${formatActivityDate(lastLostActivity.createdAt)}` : t("최근 활동 없음")}</span></span><ChevronRight size={20}/></Link>
          <div className="mt-3 flex items-center justify-between border-t border-orange-300/50 pt-3 text-sm"><span>{lostItems.length > 1 ? `${lostItems.length}개 ${t("분실 중")}` : t("분실 중")}</span><Link href="/messages" className="font-semibold">{t("대화 보기")} <ChevronRight className="inline" size={15}/></Link></div>
        </section> : <section className={`rounded-2xl border p-5 ${surface}`}>
          {isLoading ? <div className="h-16 animate-pulse rounded-xl bg-muted"/> : items.length === 0 ? <><div className="flex items-center gap-3"><PackagePlus className="text-primary" size={26}/><div><h1 className="text-lg font-bold">{t("첫 소지품을 등록해 보세요")}</h1><p className="mt-1 text-sm text-muted-foreground">{t("등록된 소지품이 없습니다.")}</p></div></div><Link href="/register?mode=create" className="mt-4 inline-flex min-h-11 items-center rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground">{t("소지품 등록하기")}</Link></> : <><h1 className="text-lg font-bold">{t("등록된 소지품")} {items.length}{t("개")}</h1><p className="mt-1 text-sm text-muted-foreground">{t("소지품 정보를 확인하고 관리하세요")}</p></>}
        </section>}

        <button type="button" onClick={() => setSelectionOpen(true)} disabled={items.length === 0 || isLoading} className="flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl bg-primary px-5 text-base font-bold text-primary-foreground shadow-sm disabled:opacity-50"><ScanLine size={19}/>{t("잃어버렸어요")}</button>
        <div className="grid grid-cols-2 gap-3"><Link href="/items/claim" className={`flex min-h-12 items-center justify-center gap-2 rounded-xl border px-3 text-sm font-semibold ${surface}`}><QrCode size={17}/>{t("스티커 연결")}</Link><Link href="/register?mode=create" className={`flex min-h-12 items-center justify-center gap-2 rounded-xl border px-3 text-sm font-semibold ${surface}`}><PackagePlus size={17}/>{t("물건 추가")}</Link></div>

        {checklistItems.length > 0 && <section className={`rounded-2xl border p-4 ${surface}`}><h2 className="text-sm font-bold">{t("시작 체크리스트")}</h2><div className="mt-3 space-y-2">{checklistItems.map((entry) => <Link key={entry.label} href={entry.href} className="flex min-h-11 items-center justify-between rounded-xl bg-muted/60 px-3 text-sm font-medium">{entry.label}<ChevronRight size={16}/></Link>)}</div></section>}
        {todayTasks.length > 0 && <section className={`rounded-2xl border p-4 ${surface}`}><h2 className="text-sm font-bold">{t("오늘 할 일")}</h2><div className="mt-2 space-y-2">{todayTasks.map((task) => <Link key={task.label} href={task.href} className="flex min-h-11 items-center justify-between text-sm"><span>{task.label}</span><ChevronRight size={16}/></Link>)}</div></section>}

        <section className={`overflow-hidden rounded-2xl border ${surface}`}>
          <div className="flex items-center justify-between px-4 py-4"><h2 className="font-bold">{t("최근 활동")}</h2><Link href="/activity" className="inline-flex min-h-10 items-center gap-1 text-sm font-semibold text-primary">{t("전체 보기")} <ChevronRight size={16}/></Link></div>
          {notificationsLoading ? <div className="space-y-3 px-4 pb-4"><div className="h-10 animate-pulse rounded-lg bg-muted"/><div className="h-10 animate-pulse rounded-lg bg-muted"/></div> : activity.length === 0 ? <p className="px-4 pb-5 text-center text-sm text-muted-foreground">{t("아직 활동이 없어요")}</p> : activity.map((entry) => {
            const item = items.find((candidate) => candidate.id === entry.itemId)
            const title = entry.type === "message" ? t("새 메시지") : entry.type.includes("report") ? t("제보 도착") : entry.type.includes("location") ? t("위치 공유하기") : entry.type.includes("item") ? t("물품 등록") : entry.title
            const href = entry.type === "message" ? "/messages" : entry.actionUrl?.startsWith("/") ? entry.actionUrl : entry.itemId ? `/items?item=${encodeURIComponent(entry.itemId)}` : "/activity"
            const Icon = entry.type === "message" ? MessageCircle : entry.type.includes("location") ? MapPin : entry.type.includes("report") ? ScanLine : PackagePlus
            return <Link key={entry.id} href={href} className="flex items-center gap-3 border-t border-border px-4 py-3 text-foreground">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground"><Icon size={18}/></span><span className="min-w-0 flex-1"><strong className="block truncate text-sm">{title}{entry.count > 1 ? ` · ${entry.count}` : ""}</strong><span className="mt-1 block truncate text-xs text-muted-foreground">{item?.name ?? entry.body ?? entry.title}</span></span><time className="shrink-0 text-[11px] text-muted-foreground">{formatActivityDate(entry.createdAt)}</time>
            </Link>
          })}
        </section>

        {smartstoreHref && <a href={smartstoreHref} target="_blank" rel="noopener noreferrer" className={`flex min-h-14 items-center justify-between rounded-2xl border px-4 text-sm font-semibold ${surface}`}>{t("실물 스티커 구매하기")} <ChevronRight size={17}/></a>}
      </main>
    </div>

    {selectionOpen && <div role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelectionOpen(false) }} className="fixed inset-0 z-[90] flex items-end justify-center bg-black/45"><section role="dialog" aria-modal="true" aria-labelledby="lost-select-title" className="max-h-[80dvh] w-full max-w-[480px] overflow-y-auto rounded-t-3xl bg-background p-5 pb-[calc(20px+env(safe-area-inset-bottom))]"><div className="mx-auto mb-4 h-1 w-9 rounded-full bg-muted"/><h2 id="lost-select-title" className="mb-4 text-lg font-bold">{t("물건을 선택하세요")}</h2><div className="space-y-2">{items.map((item) => <button key={item.id} type="button" onClick={() => { setSelectionOpen(false); navigate(`/items?item=${encodeURIComponent(item.id)}&intent=lost`) }} className="flex min-h-14 w-full items-center gap-3 rounded-xl border border-border bg-card p-3 text-left"><ItemThumb imageUrl={item.imageUrl} category={item.category} size={42}/><span className="min-w-0 flex-1 truncate text-sm font-semibold">{item.name}</span><ChevronRight size={18}/></button>)}</div><button type="button" onClick={() => setSelectionOpen(false)} className="mt-4 min-h-11 w-full rounded-xl border border-border text-sm font-semibold">{t("취소")}</button></section></div>}
  </div>
}
