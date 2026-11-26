import { useState } from "react"
import { Link } from "wouter"
import {
  Bell, BriefcaseBusiness, ChevronRight, Headphones, KeyRound, Laptop,
  Package, Plus, QrCode, Smartphone, Watch, Wallet, MessageCircle,
  Settings, LayoutDashboard,
} from "lucide-react"
import { useItems, useOwnerMessageConversations } from "@/hooks/use-items"
import { ITEM_CATEGORIES } from "@/constants"
import { SafeTagLogo } from "@/components/ui/safetag-logo"
import type { Item } from "@/types"

type ItemFilter = "all" | "safe" | "lost"

const categoryLabel = (category: string) =>
  ITEM_CATEGORIES.find((entry) => entry.value === category)?.label ?? category

function CategoryIcon({ category, className = "h-5 w-5" }: { category: string; className?: string }) {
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
  return <Icon className={className} strokeWidth={1.8} aria-hidden="true" />
}

function ItemThumbnail({ item }: { item: Item }) {
  const [imageFailed, setImageFailed] = useState(false)
  return (
    <span className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-[14px] border border-[#E5E8EB]/50 bg-[#F2F4F6] text-[#4E5968]">
      {item.imageUrl && !imageFailed ? (
        <img
          src={item.imageUrl}
          alt=""
          loading="lazy"
          className="h-full w-full object-contain p-1"
          onError={() => setImageFailed(true)}
        />
      ) : <CategoryIcon category={item.category} />}
    </span>
  )
}

function ItemRow({ item }: { item: Item }) {
  const isLost = item.status === "lost"
  return (
    <article className="flex min-w-0 items-center justify-between px-4 py-3.5 transition-colors active:bg-[#F8FAFC]">
      <Link
        href={`/dashboard/items?edit=${encodeURIComponent(item.id)}`}
        aria-label={`${item.name} 상세 및 상태 관리`}
        className="flex min-w-0 flex-1 items-center rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-[#3182F6]"
      >
        <ItemThumbnail item={item} />
        <span className="ml-3.5 min-w-0 flex-1">
          <span className="block truncate text-[15px] font-bold text-[#191F28]">{item.name}</span>
          <span className="mt-1 flex min-w-0 items-center gap-1.5 text-[12.5px]">
            <span className="truncate text-[#8B95A1]">{categoryLabel(item.category)}</span>
            <span className="shrink-0 text-[#B0B8C1]">·</span>
            <span className={isLost ? "shrink-0 font-bold text-[#F04452]" : "shrink-0 font-semibold text-[#00B06B]"}>
              {isLost ? "분실 중" : "보호 중"}
            </span>
          </span>
        </span>
      </Link>
      <div className="ml-3 flex shrink-0 items-center gap-2">
        <Link
          href={`/dashboard/items?item=${encodeURIComponent(item.id)}&view=qr`}
          onClick={(event) => event.stopPropagation()}
          aria-label={`${item.name} QR 코드 보기`}
          className="flex h-9 w-9 items-center justify-center rounded-[11px] bg-[#F2F4F6] text-[#191F28] transition-all hover:bg-[#E5E8EB] active:scale-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3182F6]"
        >
          <QrCode className="h-[17px] w-[17px]" strokeWidth={1.9} />
        </Link>
        <Link
          href={`/dashboard/items?edit=${encodeURIComponent(item.id)}`}
          aria-label={`${item.name} 상세`}
          className="flex h-8 w-4 items-center justify-center text-[#B0B8C1]"
        >
          <ChevronRight className="h-4 w-4" />
        </Link>
      </div>
    </article>
  )
}

function DashboardBottomNav({ unreadCount }: { unreadCount: number }) {
  const tabs = [
    { href: "/dashboard", label: "내 소지품", Icon: LayoutDashboard, active: true },
    { href: "/dashboard/messages", label: "메시지", Icon: MessageCircle, active: false },
    { href: "/dashboard/settings", label: "마이페이지", Icon: Settings, active: false },
  ]
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-[#E5E8EB]/80 bg-white/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl" aria-label="주요 메뉴">
      <div className="mx-auto grid h-[58px] w-full max-w-[480px] grid-cols-3">
        {tabs.map(({ href, label, Icon, active }) => (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={`flex min-w-0 flex-col items-center justify-center gap-1 transition-transform active:scale-95 ${active ? "font-bold text-[#191F28]" : "font-medium text-[#8B95A1]"}`}
          >
            <span className="relative flex h-[22px] w-[22px] shrink-0 items-center justify-center">
              <Icon className="h-[22px] w-[22px] shrink-0" strokeWidth={active ? 2.2 : 1.75} aria-hidden="true" />
              {href === "/dashboard/messages" && unreadCount > 0 && (
                <span className="absolute -right-2 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#F04452] px-1 text-[9px] font-bold text-white">
                  {unreadCount > 99 ? "99+" : unreadCount}
                </span>
              )}
            </span>
            <span className="text-[10.5px] leading-none tracking-tight">{label}</span>
          </Link>
        ))}
      </div>
    </nav>
  )
}

export default function DashboardPage() {
  const { data: items = [], isLoading, isError, refetch } = useItems()
  const { data: conversations = [] } = useOwnerMessageConversations()
  const [filter, setFilter] = useState<ItemFilter>("all")
  const [permission, setPermission] = useState<NotificationPermission | "unsupported">(() => {
    if (typeof window === "undefined" || !("Notification" in window)) return "unsupported"
    return window.Notification.permission
  })
  const [permissionBusy, setPermissionBusy] = useState(false)

  const unreadCount = conversations.reduce((total, conversation) => total + conversation.unreadCount, 0)
  const lostCount = items.filter((item) => item.status === "lost").length
  const safeCount = items.length - lostCount
  const alertCount = lostCount + unreadCount
  const visibleItems = items.filter((item) => filter === "all" || (filter === "lost" ? item.status === "lost" : item.status !== "lost"))

  const enableNotifications = async () => {
    if (typeof window === "undefined" || !("Notification" in window)) {
      setPermission("unsupported")
      return
    }
    setPermissionBusy(true)
    try {
      setPermission(await window.Notification.requestPermission())
    } finally {
      setPermissionBusy(false)
    }
  }

  return (
    <div className="mx-auto flex min-h-[100dvh] w-full max-w-[480px] flex-col bg-[#F2F4F6] pb-[calc(58px+env(safe-area-inset-bottom))] text-[#191F28] antialiased selection:bg-[#3182F6]/15">
      <header className="sticky top-0 z-30 flex h-[56px] shrink-0 items-center justify-between bg-[#F2F4F6]/85 px-5 backdrop-blur-xl">
        <SafeTagLogo className="h-6 w-auto max-w-[132px] object-contain" />
        <div className="flex items-center gap-2">
          {permission === "default" && (
            <button
              type="button"
              onClick={() => void enableNotifications()}
              disabled={permissionBusy}
              aria-label="알림 권한 켜기"
              className="relative flex h-9 w-9 items-center justify-center rounded-full bg-white text-[#191F28] shadow-[0_1px_4px_rgba(0,0,0,0.04)] transition-transform active:scale-95 disabled:opacity-60"
            >
              <Bell className="h-[17px] w-[17px]" strokeWidth={1.9} />
              <span className="absolute right-0.5 top-0.5 h-2 w-2 rounded-full bg-[#F04452] ring-2 ring-white" />
            </button>
          )}
          <Link
            href="/dashboard/register"
            className="flex h-9 items-center gap-1 rounded-full bg-[#191F28] px-3.5 text-[13px] font-semibold text-white shadow-[0_2px_6px_rgba(25,31,40,0.12)] transition-all active:scale-95 active:bg-[#333D4B]"
          >
            <Plus className="h-4 w-4" strokeWidth={2.2} />
            등록
          </Link>
        </div>
      </header>

      <section className="mt-1.5 px-5" aria-label="소지품 상태 요약">
        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-[22px] bg-white p-4 shadow-[0_1px_3px_rgba(0,0,0,0.02)]">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[13px] font-medium text-[#6B7684]">보호 중인 소지품</span>
              <span className="h-2 w-2 shrink-0 rounded-full bg-[#00C471]" />
            </div>
            <div className="mt-2.5 flex items-baseline">
              <span className="text-[28px] font-extrabold leading-none tracking-tight text-[#191F28] tabular-nums">{isLoading ? "—" : safeCount}</span>
              <span className="ml-1 text-[15px] font-semibold text-[#8B95A1]">개</span>
            </div>
          </div>
          <div className="rounded-[22px] bg-white p-4 shadow-[0_1px_3px_rgba(0,0,0,0.02)]">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[13px] font-medium text-[#6B7684]">분실 · 새 알림</span>
              <span className={`h-2 w-2 shrink-0 rounded-full ${alertCount > 0 ? "bg-[#F04452]" : "bg-[#B0B8C1]"}`} />
            </div>
            <div className="mt-2.5 flex items-baseline">
              <span className={`text-[28px] font-extrabold leading-none tracking-tight tabular-nums ${alertCount > 0 ? "text-[#F04452]" : "text-[#191F28]"}`}>{isLoading ? "—" : alertCount}</span>
              <span className="ml-1 text-[15px] font-semibold text-[#8B95A1]">건</span>
            </div>
          </div>
        </div>
        {unreadCount > 0 && (
          <Link
            href="/dashboard/messages"
            className="mt-3 flex w-full items-center justify-between gap-3 rounded-[18px] bg-[#191F28] px-4 py-3.5 text-white shadow-[0_4px_12px_rgba(25,31,40,0.12)] transition-transform active:scale-[0.99]"
          >
            <span className="flex min-w-0 items-center gap-2.5">
              <span className="relative h-2 w-2 shrink-0 rounded-full bg-[#F04452]">
                <span className="absolute inset-0 animate-ping rounded-full bg-[#F04452] opacity-60" />
              </span>
              <span className="truncate text-[14px] font-semibold">새 습득 메시지 {unreadCount}건 도착</span>
            </span>
            <span className="shrink-0 text-[13px] font-bold text-[#3182F6]">확인하기 &gt;</span>
          </Link>
        )}
      </section>

      <section className="mt-7 flex-1 px-5 pb-6" aria-label="내 소지품 목록">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h1 className="text-[18px] font-bold tracking-tight text-[#191F28]">내 소지품</h1>
          <div className="flex shrink-0 items-center rounded-[10px] bg-[#E5E8EB]/80 p-0.5" role="group" aria-label="소지품 필터">
            {([
              ["all", "전체"],
              ["safe", "보호 중"],
              ["lost", "분실"],
            ] as const).map(([value, label]) => {
              const active = filter === value
              return (
                <button
                  key={value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setFilter(value)}
                  className={`rounded-[8px] px-2.5 py-1 text-[12px] font-semibold transition-all ${active ? "bg-white text-[#191F28] shadow-[0_1px_2px_rgba(0,0,0,0.06)]" : "text-[#6B7684]"}`}
                >
                  {label}
                </button>
              )
            })}
          </div>
        </div>

        {isError ? (
          <div className="rounded-[24px] bg-white p-6 text-center">
            <p className="text-[14px] font-medium text-[#4E5968]">소지품을 불러오지 못했습니다.</p>
            <button type="button" onClick={() => void refetch()} className="mt-3 rounded-xl bg-[#3182F6] px-4 py-2.5 text-[13px] font-semibold text-white">다시 시도</button>
          </div>
        ) : isLoading ? (
          <div className="divide-y divide-[#F2F4F6] overflow-hidden rounded-[24px] bg-white shadow-[0_1px_3px_rgba(0,0,0,0.02)]" aria-label="소지품 불러오는 중">
            {[0, 1, 2].map((index) => (
              <div key={index} className="flex animate-pulse items-center gap-3.5 px-4 py-3.5">
                <span className="h-12 w-12 shrink-0 rounded-[14px] bg-[#F2F4F6]" />
                <span className="min-w-0 flex-1 space-y-2">
                  <span className="block h-3.5 w-2/3 rounded bg-[#F2F4F6]" />
                  <span className="block h-3 w-1/3 rounded bg-[#F2F4F6]" />
                </span>
                <span className="h-9 w-9 rounded-[11px] bg-[#F2F4F6]" />
              </div>
            ))}
          </div>
        ) : visibleItems.length === 0 ? (
          <div className="flex flex-col items-center rounded-[24px] bg-white px-6 py-12 text-center">
            <div className="mb-3.5 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#F2F4F6] text-[#8B95A1]">
              <Package className="h-6 w-6" strokeWidth={1.8} />
            </div>
            <h2 className="text-[16px] font-bold text-[#191F28]">{items.length === 0 ? "등록된 소지품이 없어요" : "해당하는 소지품이 없어요"}</h2>
            <p className="mt-1 text-[13px] text-[#8B95A1]">{items.length === 0 ? "우측 상단 + 등록 버튼을 눌러 첫 소지품을 연결해 보세요" : "다른 필터를 선택해 보세요"}</p>
          </div>
        ) : (
          <div className="divide-y divide-[#F2F4F6] overflow-hidden rounded-[24px] bg-white shadow-[0_1px_3px_rgba(0,0,0,0.02)]">
            {visibleItems.map((item) => <ItemRow key={item.id} item={item} />)}
          </div>
        )}
      </section>

      <DashboardBottomNav unreadCount={unreadCount} />
    </div>
  )
}
