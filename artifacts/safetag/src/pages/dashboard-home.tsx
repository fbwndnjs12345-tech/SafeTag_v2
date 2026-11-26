import { useMemo, useState } from "react"
import { Link } from "wouter"
import {
  AlertTriangle,
  Bell,
  BriefcaseBusiness,
  Check,
  ChevronRight,
  CircleHelp,
  Headphones,
  KeyRound,
  Laptop,
  Loader2,
  Plus,
  QrCode,
  ShieldCheck,
  Smartphone,
  Watch,
  Wallet,
  Package,
} from "lucide-react"
import { useAuth } from "@/hooks/use-auth"
import { useItems, useUpdateItemStatus, useOwnerMessageConversations } from "@/hooks/use-items"
import { useNotifications } from "@/hooks/use-notifications"
import { ITEM_STATUSES, ITEM_CATEGORIES, type ItemStatus } from "@/constants"
import type { Item } from "@/types"

const categoryLabel = (category: string) =>
  ITEM_CATEGORIES.find((entry) => entry.value === category)?.label ?? category

function CategoryIcon({ category, className }: { category: string; className?: string }) {
  const value = category.toLowerCase()
  const Icon = /electronics/.test(value) ? Smartphone
    : /bag/.test(value) ? BriefcaseBusiness
    : /keys/.test(value) ? KeyRound
    : /wallet/.test(value) ? Wallet
    : /bicycle|sports/.test(value) ? Watch
    : /clothing/.test(value) ? ShieldCheck
    : /accessories/.test(value) ? Headphones
    : /laptop/.test(value) ? Laptop
    : Package
  return <Icon className={className ?? "h-5 w-5"} strokeWidth={1.8} />
}

function ItemRow({ item, onToggleStatus, isUpdating }: {
  item: Item
  onToggleStatus: (item: Item) => void
  isUpdating: boolean
}) {
  const isLost = item.status === "lost"
  const statusLabel = ITEM_STATUSES[item.status]?.label ?? item.status

  return (
    <article className="flex min-h-[76px] items-center gap-3 rounded-2xl border border-[#F2F4F6] bg-[#F8FAFC] px-3 py-2.5">
      <Link
        href={`/dashboard/items?edit=${encodeURIComponent(item.id)}`}
        className="flex min-w-0 flex-1 items-center gap-3 rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-[#3182F6]"
        aria-label={`${item.name} 상세 정보`}
      >
        <span className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-[14px] bg-white text-[#8B95A1]">
          {item.imageUrl ? (
            <img src={item.imageUrl} alt="" className="h-full w-full object-cover" loading="lazy" />
          ) : (
            <CategoryIcon category={item.category} />
          )}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[15px] font-bold leading-5 text-[#191F28]">{item.name}</span>
          <span className="mt-1 flex min-w-0 items-center gap-1.5 text-[12px] leading-4 text-[#8B95A1]">
            <span className="truncate">{categoryLabel(item.category)}</span>
            <span aria-hidden="true">·</span>
            <span className={isLost ? "shrink-0 font-semibold text-[#F04452]" : "shrink-0"}>
              {isLost ? "분실 중" : statusLabel}
            </span>
          </span>
        </span>
      </Link>

      <button
        type="button"
        onClick={() => onToggleStatus(item)}
        disabled={isUpdating}
        className={`flex h-8 shrink-0 items-center rounded-full px-2.5 text-[11px] font-semibold transition-colors disabled:opacity-50 ${
          isLost ? "bg-[#FFF0F1] text-[#F04452]" : "bg-white text-[#6B7684]"
        }`}
        aria-label={isLost ? `${item.name} 분실 상태 해제` : `${item.name} 분실 신고`}
      >
        {isUpdating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : isLost ? "분실 해제" : "분실 신고"}
      </button>

      <Link
        href={`/dashboard/items?item=${encodeURIComponent(item.id)}&view=qr`}
        aria-label={`${item.name} QR 보기`}
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-[#3182F6] transition-colors hover:bg-[#E8F3FF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3182F6]"
      >
        <QrCode className="h-[18px] w-[18px]" />
      </Link>
    </article>
  )
}

export default function DashboardPage() {
  const { user } = useAuth()
  const { data: items = [], isLoading: itemsLoading, isError: itemsError, refetch } = useItems()
  const { data: conversations = [] } = useOwnerMessageConversations()
  const { data: notifications = [] } = useNotifications()
  const updateStatus = useUpdateItemStatus()
  const [permission, setPermission] = useState<NotificationPermission | "unsupported">(() => {
    if (typeof window === "undefined" || !("Notification" in window)) return "unsupported"
    return window.Notification.permission
  })
  const [permissionBusy, setPermissionBusy] = useState(false)

  const unreadMessages = useMemo(
    () => conversations.reduce((total, conversation) => total + conversation.unreadCount, 0),
    [conversations],
  )
  const unreadNotifications = notifications.filter((notification) => !notification.read).length
  const lostItems = items.filter((item) => item.status === "lost")
  const hasUrgentActivity = unreadMessages > 0 || lostItems.length > 0
  const isPermissionGranted = permission === "granted"

  const requestNotificationPermission = async () => {
    if (typeof window === "undefined" || !("Notification" in window)) {
      setPermission("unsupported")
      return
    }
    setPermissionBusy(true)
    try {
      const next = await window.Notification.requestPermission()
      setPermission(next)
    } finally {
      setPermissionBusy(false)
    }
  }

  const toggleItemStatus = (item: Item) => {
    const nextStatus: ItemStatus = item.status === "lost" ? "active" : "lost"
    updateStatus.mutate({ id: item.id, status: nextStatus })
  }

  return (
    <div className="mx-auto flex min-h-[100dvh] w-full max-w-3xl flex-col bg-white pb-5 text-[#191F28]">
      <header className="flex h-14 shrink-0 items-center justify-between border-b border-[#F2F4F6]">
        <div className="flex items-baseline gap-2">
          <h1 className="text-[22px] font-bold tracking-[-0.045em] text-[#191F28]">내 소지품</h1>
          <span className="text-[15px] font-bold tabular-nums text-[#3182F6]">
            {itemsLoading ? "—" : items.length}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href="/dashboard/messages"
            aria-label={`메시지 알림 ${unreadMessages}개`}
            className="relative flex h-10 w-10 items-center justify-center rounded-full text-[#4E5968] hover:bg-[#F8FAFC]"
          >
            <Bell className="h-5 w-5" />
            {unreadMessages > 0 && (
              <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#F04452] px-1 text-[9px] font-bold text-white">
                {unreadMessages > 9 ? "9+" : unreadMessages}
              </span>
            )}
          </Link>
          <Link
            href="/qr-order"
            className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#E8F3FF] px-3 text-[13px] font-semibold text-[#3182F6] transition-colors hover:bg-[#DCEEFF]"
          >
            <Plus className="h-4 w-4" />
            등록
          </Link>
        </div>
      </header>

      <main className="flex flex-1 flex-col gap-4 pt-4">
        {hasUrgentActivity && (
          <Link
            href={unreadMessages > 0 ? "/dashboard/messages" : "/dashboard/items"}
            className="flex min-h-12 items-center gap-2.5 rounded-2xl bg-[#FFF0F1] px-4 py-3 text-[13px] font-semibold leading-5 text-[#D93645] transition-colors hover:bg-[#FFE7E9]"
          >
            <AlertTriangle className="h-[17px] w-[17px] shrink-0" />
            <span className="min-w-0 flex-1">
              {unreadMessages > 0
                ? `새로운 습득자 메시지 ${unreadMessages}개가 도착했어요 · 지금 확인하기`
                : `분실 상태인 물건 ${lostItems.length}개가 있어요 · 지금 확인하기`}
            </span>
            <ChevronRight className="h-4 w-4 shrink-0" />
          </Link>
        )}

        {!isPermissionGranted && (
          <section className="flex items-center gap-3 rounded-2xl bg-[#FFF8E6] px-4 py-3">
            <Bell className="h-[18px] w-[18px] shrink-0 text-[#A66A00]" />
            <div className="min-w-0 flex-1">
              <p className="text-[13px] font-semibold leading-5 text-[#664400]">
                습득 알림을 놓치지 않으려면 알림을 켜주세요
              </p>
              {permission === "unsupported" && (
                <p className="mt-0.5 text-[11px] leading-4 text-[#8B6B32]">
                  현재 브라우저에서는 알림 권한을 지원하지 않습니다.
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => void requestNotificationPermission()}
              disabled={permissionBusy || permission === "unsupported"}
              className="inline-flex h-8 shrink-0 items-center justify-center rounded-lg bg-white px-3 text-[12px] font-semibold text-[#8A5A00] disabled:opacity-50"
            >
              {permissionBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : "알림 켜기"}
            </button>
          </section>
        )}

        {itemsError ? (
          <section className="rounded-2xl border border-[#F2F4F6] bg-[#F8FAFC] p-5 text-center">
            <p className="text-[14px] font-semibold text-[#191F28]">소지품을 불러오지 못했습니다.</p>
            <button type="button" onClick={() => void refetch()} className="mt-3 min-h-10 rounded-xl bg-[#3182F6] px-4 text-[13px] font-semibold text-white">
              다시 시도
            </button>
          </section>
        ) : itemsLoading ? (
          <section className="space-y-2.5" aria-label="소지품 불러오는 중">
            {Array.from({ length: 4 }).map((_, index) => (
              <div key={index} className="h-[76px] animate-pulse rounded-2xl bg-[#F8FAFC]" />
            ))}
          </section>
        ) : items.length === 0 ? (
          <section className="flex min-h-[300px] flex-1 flex-col items-center justify-center rounded-[20px] bg-[#F8FAFC] px-6 py-10 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white text-[#3182F6]">
              <Package className="h-7 w-7" strokeWidth={1.7} />
            </div>
            <h2 className="mt-5 max-w-[260px] text-[18px] font-bold leading-[1.45] tracking-[-0.03em] text-[#191F28]">
              첫 소지품을 등록하고 QR 태그를 연결해 보세요
            </h2>
            <p className="mt-2 max-w-[260px] text-[13px] leading-5 text-[#8B95A1]">
              QR 태그를 연결하면 분실 시 습득자와 안전하게 연락할 수 있어요.
            </p>
            <Link
              href="/qr-order"
              className="mt-5 inline-flex h-12 items-center justify-center rounded-xl bg-[#3182F6] px-5 text-[14px] font-semibold text-white transition-colors hover:bg-[#1B6FE5]"
            >
              새 소지품 등록하기
            </Link>
          </section>
        ) : (
          <>
            <section className="space-y-2.5" aria-label="내 소지품 목록">
              <div className="flex items-center justify-between">
                <h2 className="text-[15px] font-bold text-[#191F28]">내 소지품</h2>
                <Link href="/dashboard/items" className="inline-flex min-h-8 items-center gap-1 text-[12px] font-semibold text-[#8B95A1]">
                  전체 관리 <ChevronRight className="h-3.5 w-3.5" />
                </Link>
              </div>
              <div className="space-y-2.5">
                {items.map((item) => (
                  <ItemRow
                    key={item.id}
                    item={item}
                    onToggleStatus={toggleItemStatus}
                    isUpdating={updateStatus.isPending && updateStatus.variables?.id === item.id}
                  />
                ))}
              </div>
            </section>

            {conversations.length > 0 && (
              <Link
                href="/dashboard/messages"
                className="flex min-h-[64px] items-center gap-3 rounded-2xl border border-[#F2F4F6] px-4 py-3 transition-colors hover:bg-[#F8FAFC]"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#E8F3FF] text-[#3182F6]">
                  <MessageCircleIcon />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[14px] font-semibold text-[#191F28]">습득자 메시지</span>
                  <span className="mt-0.5 block text-[12px] text-[#8B95A1]">
                    {unreadMessages > 0 ? `읽지 않은 메시지 ${unreadMessages}개` : `${conversations.length}개의 대화가 있어요`}
                  </span>
                </span>
                <ChevronRight className="h-4 w-4 shrink-0 text-[#8B95A1]" />
              </Link>
            )}
          </>
        )}

        <Link href="/qr-order" className="flex items-center justify-between gap-3 rounded-2xl bg-[#F8FAFC] px-4 py-3.5 transition-colors hover:bg-[#F2F4F6]">
          <span className="min-w-0">
            <span className="block text-[13px] font-semibold text-[#191F28]">SafeTag QR 스티커</span>
            <span className="mt-0.5 block text-[12px] text-[#8B95A1]">실물 태그를 주문하고 소지품에 연결하세요.</span>
          </span>
          <ChevronRight className="h-4 w-4 shrink-0 text-[#8B95A1]" />
        </Link>
      </main>
    </div>
  )
}

function MessageCircleIcon() {
  return <CircleHelp className="h-[19px] w-[19px]" />
}
