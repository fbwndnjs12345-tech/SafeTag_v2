import { useState } from "react"
import { Link } from "wouter"
import {
  Bell, BriefcaseBusiness, Headphones, KeyRound, Laptop, Loader2,
  Package, Plus, QrCode, ShieldCheck, Smartphone, Watch, Wallet,
} from "lucide-react"
import { useItems, useOwnerMessageConversations } from "@/hooks/use-items"
import { ITEM_CATEGORIES } from "@/constants"
import type { Item } from "@/types"

const categoryLabel = (category: string) =>
  ITEM_CATEGORIES.find((entry) => entry.value === category)?.label ?? category

function CategoryIcon({ category }: { category: string }) {
  const value = category.toLowerCase()
  const Icon = /electronics|phone|tablet/.test(value) ? Smartphone
    : /bag|backpack/.test(value) ? BriefcaseBusiness
    : /key/.test(value) ? KeyRound
    : /wallet/.test(value) ? Wallet
    : /bicycle|sports|watch/.test(value) ? Watch
    : /clothing|fashion/.test(value) ? ShieldCheck
    : /accessor/.test(value) ? Headphones
    : /laptop|computer/.test(value) ? Laptop
    : Package
  return <Icon className="h-[22px] w-[22px]" strokeWidth={1.8} />
}

function ItemRow({ item }: { item: Item }) {
  const isLost = item.status === "lost"
  return (
    <article className="flex items-center justify-between rounded-[20px] bg-white p-4 transition-transform active:scale-[0.99]">
      <Link
        href={`/dashboard/items?edit=${encodeURIComponent(item.id)}`}
        className="flex min-w-0 flex-1 items-center rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-[#3182F6]"
        aria-label={`${item.name} 상세 및 상태 관리`}
      >
        <span className="flex h-[52px] w-[52px] shrink-0 items-center justify-center overflow-hidden rounded-[16px] border border-[#F2F4F6] bg-[#F8FAFC] text-[#3182F6]">
          {item.imageUrl
            ? <img src={item.imageUrl} alt="" className="h-full w-full object-contain p-1.5" loading="lazy" />
            : <CategoryIcon category={item.category} />}
        </span>
        <span className="ml-3.5 min-w-0 flex-1">
          <span className="block truncate text-[16px] font-bold text-[#191F28]">{item.name}</span>
          <span className="mt-1 flex min-w-0 items-center gap-1.5 text-[13px]">
            <span className="truncate text-[#8B95A1]">{categoryLabel(item.category)}</span>
            <span className="text-[#B0B8C1]">·</span>
            <span className={isLost ? "shrink-0 font-bold text-[#F04452]" : "shrink-0 font-medium text-[#00B06B]"}>
              {isLost ? "분실 신고됨" : "보호 중"}
            </span>
          </span>
        </span>
      </Link>
      <Link
        href={`/dashboard/items?item=${encodeURIComponent(item.id)}&view=qr`}
        onClick={(event) => event.stopPropagation()}
        aria-label={`${item.name} QR 코드 보기`}
        className="ml-3 flex h-[34px] shrink-0 items-center gap-1.5 rounded-[10px] bg-[#F2F4F6] px-3 text-[13px] font-bold text-[#191F28] transition-colors hover:bg-[#E8F3FF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3182F6]"
      >
        <QrCode className="h-4 w-4" />
        QR
      </Link>
    </article>
  )
}

export default function DashboardPage() {
  const { data: items = [], isLoading, isError, refetch } = useItems()
  const { data: conversations = [] } = useOwnerMessageConversations()
  const [permission, setPermission] = useState<NotificationPermission | "unsupported">(() => {
    if (typeof window === "undefined" || !("Notification" in window)) return "unsupported"
    return window.Notification.permission
  })
  const [permissionBusy, setPermissionBusy] = useState(false)
  const unreadCount = conversations.reduce((total, conversation) => total + conversation.unreadCount, 0)
  const lostCount = items.filter((item) => item.status === "lost").length
  const safeCount = items.length - lostCount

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
    <div className="-mx-3 -mt-4 flex min-h-[100dvh] flex-col bg-[#F2F4F6] pb-[calc(76px+env(safe-area-inset-bottom))] text-[#191F28] sm:-mx-4 lg:mx-0 lg:-mt-5">
      <header className="flex h-[52px] shrink-0 items-center justify-between px-5">
        <div className="flex items-center gap-2" aria-label="SafeTag">
          <svg viewBox="0 0 24 24" width="24" height="24" fill="none" aria-hidden="true">
            <path d="M12 2.5 20 5.6v5.7c0 5.1-3.3 8.5-8 10.2-4.7-1.7-8-5.1-8-10.2V5.6L12 2.5Z" fill="#3182F6"/>
            <path d="M8.1 11.8 10.6 14.2 15.9 8.9" stroke="white" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
            <path d="M12 5.2v1.3" stroke="#B9D9FF" strokeWidth="1.2" strokeLinecap="round"/>
          </svg>
          <span className="text-[18px] font-extrabold tracking-tight text-[#191F28]">Safe<span className="text-[#3182F6]">Tag</span></span>
        </div>
        {permission !== "granted" && (
          <button
            type="button"
            onClick={() => void enableNotifications()}
            disabled={permissionBusy || permission === "unsupported"}
            className="flex h-[28px] items-center rounded-full bg-[#E8F3FF] px-2.5 text-[12px] font-semibold text-[#3182F6] disabled:opacity-50"
          >
            {permissionBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : "알림 켜기"}
          </button>
        )}
      </header>

      <section className="mx-5 mt-1 rounded-[24px] bg-white p-5 shadow-[0_2px_12px_rgba(0,0,0,0.03)]">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-[12px] font-semibold text-[#3182F6]">내 소지품 현황</p>
        <h1 className="mt-1 text-[21px] font-bold leading-[1.35] text-[#191F28]">
          {lostCount === 0 ? (
            <>총 <span className="tabular-nums">{items.length}</span>개의 소지품이 안전하게 보호되고 있어요</>
          ) : (
            <>현재 <span className="font-extrabold text-[#F04452]">{lostCount}</span>개의 소지품이 분실 상태예요</>
          )}
            </h1>
          </div>
          <div className="flex h-[44px] w-[44px] shrink-0 items-center justify-center rounded-[14px] bg-[#E8F3FF] text-[#3182F6]">
            <ShieldCheck className="h-[24px] w-[24px]" strokeWidth={1.9} />
          </div>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <span className="flex items-center gap-1.5 rounded-[10px] bg-[#F2F4F6] px-3 py-1.5 text-[13px] font-medium text-[#4E5968]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#00C471]" />
            정상 보호 {safeCount}개
          </span>
          <span className={`flex items-center gap-1.5 rounded-[10px] px-3 py-1.5 text-[13px] ${lostCount > 0 ? "bg-[#FFF0F1] font-semibold text-[#F04452]" : "bg-[#F2F4F6] font-medium text-[#8B95A1]"}`}>
            <span className={`h-1.5 w-1.5 rounded-full ${lostCount > 0 ? "bg-[#F04452]" : "bg-[#8B95A1]"}`} />
            분실 중 {lostCount}개
          </span>
        </div>
        {unreadCount > 0 && (
          <Link
            href="/dashboard/messages"
            className="mt-4 flex items-center justify-between gap-2 rounded-[14px] bg-[#FFF0F1] px-3.5 py-2.5 text-[#F04452]"
          >
            <span className="flex min-w-0 items-center gap-2">
              <Bell className="h-[18px] w-[18px] shrink-0" />
              <span className="truncate text-[14px] font-bold">새 습득 메시지 {unreadCount}건이 도착했어요</span>
            </span>
            <span className="ml-2 shrink-0 text-[13px] font-semibold">확인하기 &gt;</span>
          </Link>
        )}
      </section>

      <div className="mt-7 mb-3 flex items-center justify-between px-5">
        <h2 className="text-[16px] font-bold text-[#191F28]">등록된 소지품</h2>
        <span className="text-[13px] font-medium text-[#8B95A1]">총 {isLoading ? "—" : items.length}개</span>
      </div>

      <section className="flex flex-col gap-3 px-5" aria-label="등록된 소지품 목록">
        {isError ? (
          <div className="rounded-[20px] bg-white p-6 text-center">
            <p className="text-[14px] font-medium text-[#4E5968]">소지품을 불러오지 못했습니다.</p>
            <button type="button" onClick={() => void refetch()} className="mt-3 rounded-xl bg-[#3182F6] px-4 py-2.5 text-[13px] font-semibold text-white">다시 시도</button>
          </div>
        ) : isLoading ? (
          Array.from({ length: 3 }).map((_, index) => <div key={index} className="h-[84px] animate-pulse rounded-[20px] bg-white" />)
        ) : items.length === 0 ? (
          <div className="flex flex-col items-center rounded-[24px] bg-white p-8 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-[#E8F3FF] text-[#3182F6]">
              <Package className="h-7 w-7" strokeWidth={1.8} />
            </div>
            <h3 className="mt-4 text-[17px] font-bold text-[#191F28]">아직 등록된 소지품이 없어요</h3>
            <p className="mt-1.5 text-[14px] text-[#8B95A1]">자주 잃어버리는 물건에 SafeTag QR을 연결해 보세요</p>
          </div>
        ) : items.map((item) => <ItemRow key={item.id} item={item} />)}
      </section>

      <Link
        href="/dashboard/register"
        aria-label="새 소지품 등록"
        className="fixed bottom-[calc(76px+env(safe-area-inset-bottom))] right-5 z-30 flex h-[48px] items-center gap-1.5 rounded-full bg-[#3182F6] px-4 text-[14px] font-bold text-white shadow-[0_6px_20px_rgba(49,130,246,0.35)] transition-transform active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#191F28] focus-visible:ring-offset-2"
      >
        <Plus className="h-[18px] w-[18px]" />
        소지품 등록
      </Link>
    </div>
  )
}
