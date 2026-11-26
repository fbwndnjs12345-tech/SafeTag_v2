import { useState } from "react"
import { Link } from "wouter"
import {
  BriefcaseBusiness,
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
import { useItems, useOwnerMessageConversations } from "@/hooks/use-items"
import { ITEM_CATEGORIES } from "@/constants"
import type { Item } from "@/types"

const categoryLabel = (category: string) =>
  ITEM_CATEGORIES.find((entry) => entry.value === category)?.label ?? category

function CategoryIcon({ category }: { category: string }) {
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
  return <Icon className="h-5 w-5" strokeWidth={1.8} />
}

function ItemRow({ item }: { item: Item }) {
  const isLost = item.status === "lost"
  return (
    <article className="flex h-[76px] items-center gap-3 rounded-2xl bg-[#F8FAFC] px-3">
      <Link
        href={`/dashboard/items?edit=${encodeURIComponent(item.id)}`}
        className="flex min-w-0 flex-1 items-center gap-3 rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-[#3182F6]"
        aria-label={`${item.name} 상세 및 관리`}
      >
        <span className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-white text-[#8B95A1]">
          {item.imageUrl ? (
            <img src={item.imageUrl} alt="" className="h-full w-full object-cover" loading="lazy" />
          ) : (
            <CategoryIcon category={item.category} />
          )}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[16px] font-bold leading-5 text-[#191F28]">{item.name}</span>
          <span className={`mt-1 block truncate text-[13px] leading-4 ${isLost ? "font-semibold text-[#F04452]" : "text-[#8B95A1]"}`}>
            {isLost ? "분실 신고됨" : `${categoryLabel(item.category)} · 보호 중`}
          </span>
        </span>
      </Link>
      <Link
        href={`/dashboard/items?item=${encodeURIComponent(item.id)}&view=qr`}
        aria-label={`${item.name} QR 코드 보기`}
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-[#3182F6] transition-colors hover:bg-[#E8F3FF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3182F6]"
      >
        <QrCode className="h-[19px] w-[19px]" />
      </Link>
    </article>
  )
}

export default function DashboardPage() {
  const { data: items = [], isLoading: itemsLoading, isError: itemsError, refetch } = useItems()
  const { data: conversations = [] } = useOwnerMessageConversations()
  const [permission, setPermission] = useState<NotificationPermission | "unsupported">(() => {
    if (typeof window === "undefined" || !("Notification" in window)) return "unsupported"
    return window.Notification.permission
  })
  const [permissionBusy, setPermissionBusy] = useState(false)
  const unreadMessages = conversations.reduce((total, conversation) => total + conversation.unreadCount, 0)

  const requestNotificationPermission = async () => {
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
    <div className="-mx-3 -mt-4 flex min-h-full w-[calc(100%+1.5rem)] flex-col bg-white text-[#191F28] sm:-mx-4 sm:-mt-4 sm:w-[calc(100%+2rem)] lg:mx-0 lg:mt-0 lg:w-full">
      <header className="flex h-14 shrink-0 items-center justify-between border-b border-[#F2F4F6] px-5">
        <div className="flex items-baseline gap-2">
          <h1 className="text-[24px] font-bold tracking-[-0.045em] text-[#191F28]">내 소지품</h1>
          <span className="text-[16px] font-bold tabular-nums text-[#3182F6]">
            {itemsLoading ? "—" : items.length}
          </span>
        </div>
        <Link
          href="/dashboard/register"
          className="inline-flex h-9 items-center gap-1 rounded-full bg-[#E8F3FF] px-3.5 text-[13px] font-semibold text-[#3182F6] transition-colors hover:bg-[#DCEEFF]"
        >
          <Plus className="h-4 w-4" />
          등록
        </Link>
      </header>

      <main className="flex flex-1 flex-col gap-3 px-5 pb-5 pt-4">
        {unreadMessages > 0 ? (
          <Link
            href="/dashboard/messages"
            className="flex h-12 shrink-0 items-center justify-between gap-3 rounded-[14px] bg-[#FFF0F1] px-4 text-[13px] font-semibold text-[#D93645]"
          >
            <span>새 습득 메시지 {unreadMessages}건이 도착했어요</span>
            <span aria-hidden="true" className="text-base">›</span>
          </Link>
        ) : permission !== "granted" ? (
          <section className="flex min-h-12 shrink-0 items-center gap-3 rounded-[14px] bg-[#FFF8E6] px-4 py-2.5">
            <div className="min-w-0 flex-1">
              <p className="text-[13px] font-semibold leading-5 text-[#664400]">
                {permission === "unsupported" ? "이 환경에서는 알림을 지원하지 않습니다" : "습득 알림을 받으려면 알림을 켜주세요"}
              </p>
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
        ) : null}

        {itemsError ? (
          <section className="rounded-2xl bg-[#F8FAFC] p-5 text-center">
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
              첫 소지품을 등록해 보세요
            </h2>
            <p className="mt-2 max-w-[260px] text-[13px] leading-5 text-[#8B95A1]">
              QR 태그를 연결하면 분실 시 습득자와 안전하게 연락할 수 있어요.
            </p>
            <Link href="/dashboard/register" className="mt-5 inline-flex h-12 items-center justify-center rounded-xl bg-[#3182F6] px-5 text-[14px] font-semibold text-white">
              새 소지품 등록하기
            </Link>
          </section>
        ) : (
          <section className="space-y-2.5" aria-label="내 소지품 목록">
            {items.map((item) => <ItemRow key={item.id} item={item} />)}
          </section>
        )}
      </main>
    </div>
  )
}
