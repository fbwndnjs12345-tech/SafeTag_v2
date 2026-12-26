import { useEffect, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { Link } from "wouter"
import { Bell, ShieldCheck, QrCode, PackagePlus, AlertTriangle, ChevronRight, ScanLine, MessageCircle } from "lucide-react"
import { useNotifications } from "@/hooks/use-notifications"
import { useItems, useOwnerMessageConversations } from "@/hooks/use-items"
import { useAuth } from "@/hooks/use-auth"
import { fetchDashboardActivity } from "@/lib/items"
import { ErrorDiagnosticView } from "@/components/error-diagnostic-view"
import { MobileNav } from "@/components/layout/mobile-nav"

function formatActivityDate(value: string | number | Date) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ""
  return new Intl.DateTimeFormat("ko-KR", { year: "numeric", month: "2-digit", day: "2-digit" })
    .format(date).replace(/\\. /g, ".").replace(/\\.$/, "")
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

  return (
    <div className="min-h-dvh bg-[#F2F4F6] px-4 pb-32 pt-3 text-[#191F28] antialiased">
      <div className="mx-auto w-full max-w-[480px]">
        <header className="flex min-h-[54px] items-center justify-between pb-2">
          <div className="flex items-center gap-2">
            <img src="/safetag-logo.png" alt="" width={25} height={25} className="object-contain" onError={event => { event.currentTarget.style.visibility = "hidden" }} />
            <strong className="text-[19px] tracking-[-0.03em]">SafeTag</strong>
          </div>
          <Link href="/activity" aria-label={`알림 모음${unreadNotifications + unreadMessages ? `, 읽지 않은 알림 ${unreadNotifications + unreadMessages}건` : ""}`} className="relative grid h-11 w-11 place-items-center rounded-full bg-white text-[#191F28] no-underline">
            <Bell size={19} />
            {(unreadNotifications + unreadMessages) > 0 && <span aria-hidden="true" className="absolute right-[7px] top-[7px] h-2 w-2 rounded-full bg-[#F04452] ring-2 ring-white" />}
          </Link>
        </header>

        <main className="flex flex-col gap-3.5">
          <section aria-label="보호 현황" className="rounded-[24px] bg-white p-6">
            <span className="text-xs font-semibold text-[#8B95A1]">내 소지품 보호 현황</span>
            {showSkeleton ? <div aria-label="보호 현황 불러오는 중" className="mt-3 h-8 w-3/4 animate-pulse rounded-lg bg-[#F2F4F6]" /> : isError ? <div className="mt-3"><ErrorDiagnosticView error={itemsError} onRetry={() => void refetch()} /></div> : <>
              <div className="mt-2 flex items-center gap-2">
                <h1 className="text-[24px] font-bold leading-[1.35] tracking-[-0.025em] text-[#191F28] break-keep">{isLoading ? "소지품을 안전하게 관리하고 있어요" : `소지품 ${items.length}개를 지키고 있어요`}</h1>
                <ShieldCheck aria-hidden="true" className="shrink-0 text-[#3182F6]" size={28} strokeWidth={1.8} />
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                <span className="rounded-full bg-[#E8F3FF] px-3 py-1.5 text-xs font-bold text-[#1B64DA]">보호 중 {isLoading ? "—" : protectedCount}개</span>
                {lostCount > 0 && <span className="rounded-full bg-[#FFEBEE] px-3 py-1.5 text-xs font-bold text-[#F04452]">분실 중 {lostCount}개</span>}
              </div>
            </>}
          </section>

          {hasUrgent && <Link href={lostCount > 0 ? "/items" : "/messages"} className="flex items-center justify-between gap-3 rounded-[24px] bg-[#FFEBEE] p-4 text-[#191F28] no-underline">
            <span className="flex min-w-0 items-center gap-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[14px] bg-white text-[#F04452]">{lostCount > 0 ? <AlertTriangle size={20} /> : <MessageCircle size={20} />}</span>
              <span className="min-w-0"><strong className="block text-sm">{lostCount > 0 && unreadMessages > 0 ? "확인이 필요한 항목이 있어요" : lostCount > 0 ? `분실 중인 물건 ${lostCount}개` : "새 습득 제보가 도착했어요"}</strong><span className="mt-1 block text-xs text-[#6B7684]">{lostCount > 0 && unreadMessages > 0 ? `분실 ${lostCount}개 · 읽지 않은 제보 ${unreadMessages}건` : lostCount > 0 ? "분실 상태와 회수 진행 상황을 확인하세요." : `읽지 않은 새 메시지 ${unreadMessages}건`}</span></span>
            </span>
            <ChevronRight size={19} className="shrink-0 text-[#F04452]" />
          </Link>}

          <section aria-label="빠른 실행" className="rounded-[24px] bg-white p-6">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold">빠른 실행</h2>
            </div>
            <div className="mt-2">
              <Link href="/items/claim" className="flex items-center gap-3 py-3.5 text-[#191F28] no-underline">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[14px] bg-[#E8F3FF] text-[#3182F6]"><QrCode size={21} /></span>
                <span className="min-w-0 flex-1"><strong className="block text-sm">실물 QR 스티커·키링 연결</strong><span className="mt-1 block text-xs text-[#8B95A1]">구매한 QR을 소지품에 연결해요</span></span>
                <ChevronRight size={18} className="text-[#B0B8C1]" />
              </Link>
              <Link href="/register" className="flex items-center gap-3 py-3.5 text-[#191F28] no-underline">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[14px] bg-[#F2F4F6] text-[#475569]"><PackagePlus size={21} /></span>
                <span className="min-w-0 flex-1"><strong className="block text-sm">새 소지품 직접 등록</strong><span className="mt-1 block text-xs text-[#8B95A1]">이름과 정보를 입력해 등록해요</span></span>
                <ChevronRight size={18} className="text-[#B0B8C1]" />
              </Link>
            </div>
          </section>

          <section aria-label="최근 활동" className="rounded-[24px] bg-white p-6">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h2 className="text-base font-bold">최근 활동</h2>
              <Link href="/activity" className="inline-flex min-h-10 items-center gap-1 text-xs font-bold text-[#3182F6] no-underline">전체 보기 <ChevronRight size={15} /></Link>
            </div>
            {activityError ? <ErrorDiagnosticView error={recentError} onRetry={() => void refetchActivity()} /> : activityLoading ? <div aria-label="최근 활동 불러오는 중" className="space-y-3 py-1"><div className="h-4 w-2/3 animate-pulse rounded bg-[#F2F4F6]" /><div className="h-4 w-1/2 animate-pulse rounded bg-[#F2F4F6]" /><div className="h-4 w-3/5 animate-pulse rounded bg-[#F2F4F6]" /></div> : activity.length === 0 ? <p className="py-5 text-center text-xs text-[#8B95A1]">아직 기록된 활동이 없습니다.</p> : <div className="space-y-1">
              {activity.slice(0, 3).map(entry => {
                const isScan = entry.type === "scan"
                const title = isScan ? "QR 태그 스캔 감지" : (entry.message || "새로운 메시지 도착")
                const activityDate = new Date(entry.createdAt)
                const dateTime = Number.isNaN(activityDate.getTime()) ? undefined : activityDate.toISOString()
                const subtitle = isScan
                  ? (entry.message || entry.itemName || "등록된 QR 태그의 스캔 기록이 있습니다.")
                  : (entry.itemName && entry.itemName !== "알림" ? entry.itemName : "습득자와의 대화 내용을 확인해 보세요.")
                return <Link key={entry.id} href={isScan && entry.itemId ? `/items?item=${encodeURIComponent(entry.itemId)}` : isScan ? "/activity" : "/messages"} className="flex items-center gap-3 py-3 text-[#191F28] no-underline">
                  <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-full ${isScan ? "bg-[#E8F3FF] text-[#3182F6]" : "bg-[#E6F9F0] text-[#12B76A]"}`}>{isScan ? <ScanLine size={18} /> : <MessageCircle size={18} />}</span>
                  <span className="min-w-0 flex-1"><strong className="block truncate text-[13px] font-bold">{title}</strong><span className="mt-1 block truncate text-xs text-[#8B95A1]">{subtitle}</span></span>
                  <time dateTime={dateTime} className="whitespace-nowrap text-[10px] tabular-nums text-[#8B95A1]">{formatActivityDate(entry.createdAt)}</time>
                </Link>
              })}
            </div>}
          </section>
        </main>
      </div>
      <MobileNav />
    </div>
  )
}
