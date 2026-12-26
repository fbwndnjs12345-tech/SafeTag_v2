import { useState } from "react"
import { Link, useLocation } from "wouter"
import { House, Package, Plus, MessageCircle, UserRound, QrCode, PenLine, X, ChevronRight } from "lucide-react"
import { useOwnerMessageConversations } from "@/hooks/use-items"
import { useLanguage } from "@/lib/language"

export function MobileNav() {
  const [rawPathname] = useLocation()
  const pathname = (() => { const path = (rawPathname.split(/[?#]/, 1)[0] || "/").replace(/\/+$/, ""); return path || "/" })()
  const searchParams = new URLSearchParams(window.location.search)
  const [, setLocation] = useLocation()
  const [addSheetOpen, setAddSheetOpen] = useState(false)
  const { data: conversations = [] } = useOwnerMessageConversations()
  const { language } = useLanguage()
  const unreadCount = conversations.reduce((total, conversation) => total + conversation.unreadCount, 0)
  const tabs = [
    { href: "/home", label: language === "en" ? "Home" : "홈", Icon: House },
    { href: "/items", label: language === "en" ? "My items" : "내 물건", Icon: Package },
    { href: "/messages", label: language === "en" ? "Messages" : "메시지", Icon: MessageCircle },
    { href: "/settings", label: language === "en" ? "My" : "마이", Icon: UserRound },
  ]
  const activeFor = (href: string) => href === "/home"
    ? pathname === "/dashboard" || pathname === "/home"
    : pathname === href || pathname.startsWith(href + "/")
  const rootTabPaths = new Set(["/home", "/dashboard", "/items", "/messages", "/settings"])
  const isItemDetail = pathname === "/items" && ["item", "edit", "view"].some(key => searchParams.has(key))
  const isMessageDetail = pathname === "/messages" && ["conversation", "conversationId", "conversation_id", "scan", "scanId"].some(key => searchParams.has(key))
  if (!rootTabPaths.has(pathname) || isItemDetail || isMessageDetail) return null

  return <>
    <nav
      aria-label={language === "en" ? "Main navigation" : "주요 메뉴"}
      className="safetag-mobile-nav fixed bottom-0 inset-x-0 z-50 grid h-[calc(60px+env(safe-area-inset-bottom))] grid-cols-5 items-center border-t border-[#E5E8EB] bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md lg:hidden"
    >
      {[
        ...tabs.slice(0, 2),
        { href: "/register", label: language === "en" ? "Add" : "등록", Icon: Plus },
        ...tabs.slice(2),
      ].map(({ href, label, Icon }) => {
        const active = href === "/register" ? false : activeFor(href)
        if (href === "/register") return (
          <button key={href} type="button" onClick={() => setAddSheetOpen(true)} aria-label={label} className="flex h-[52px] min-h-11 min-w-0 flex-col items-center justify-center gap-0.5 bg-transparent text-[#3182F6]">
            <Icon size={22} strokeWidth={2.2} />
            <span className="text-[11px] font-bold leading-[14px]">{label}</span>
          </button>
        )
        return (
          <Link key={href} href={href} aria-current={active ? "page" : undefined} aria-label={label} className={`flex h-[52px] min-h-11 min-w-0 flex-col items-center justify-center gap-0.5 no-underline ${active ? "text-[#191F28]" : "text-[#8B95A1]"}`}>
            <span className="relative grid h-6 place-items-center">
              <Icon size={22} strokeWidth={active ? 2.25 : 1.8} />
              {href === "/messages" && unreadCount > 0 && <span aria-label={language === "en" ? `${unreadCount} unread messages` : `읽지 않은 메시지 ${unreadCount}건`} className="absolute -right-3 -top-1 grid h-[15px] min-w-[15px] place-items-center rounded-full bg-[#F04452] px-1 text-[10px] font-bold text-white">{unreadCount > 99 ? "99+" : unreadCount}</span>}
            </span>
            <span className={`whitespace-nowrap text-[11px] leading-[14px] ${active ? "font-bold" : "font-medium"}`}>{label}</span>
          </Link>
        )
      })}
    </nav>

    {addSheetOpen && <div role="presentation" onClick={() => setAddSheetOpen(false)} className="fixed inset-0 z-[100] flex items-end justify-center bg-[#101828]/50">
      <section role="dialog" aria-modal="true" aria-labelledby="safetag-add-title" onClick={event => event.stopPropagation()} className="animate-in slide-in-from-bottom-4 w-full max-w-[480px] rounded-t-[28px] bg-white p-6 pb-[calc(24px+env(safe-area-inset-bottom))] text-[#191F28] duration-300 motion-reduce:animate-none motion-reduce:duration-0">
        <div className="mx-auto mb-5 h-1 w-9 rounded-full bg-[#D8DDE3]" />
        <div className="mb-4 flex items-center justify-between">
          <h2 id="safetag-add-title" className="text-lg font-extrabold">소지품 등록 방법</h2>
          <button type="button" onClick={() => setAddSheetOpen(false)} aria-label="닫기" className="grid min-h-11 min-w-11 place-items-center rounded-full text-[#6B7684]"><X size={20} /></button>
        </div>
        <button type="button" onClick={() => { setAddSheetOpen(false); setLocation("/items/claim") }} className="mb-2 flex min-h-[76px] w-full items-center gap-3.5 rounded-2xl border-0 bg-[#F2F4F6] p-4 text-left text-[#191F28]">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-[13px] bg-[#E8F3FF] text-[#3182F6]"><QrCode size={22} /></span>
          <span><strong className="block text-[15px]">실물 SafeTag QR 스캔 등록</strong><span className="mt-1 block text-xs text-[#8B95A1]">구매한 스티커·키링의 QR을 찍어 연결해요</span></span>
          <ChevronRight className="ml-auto shrink-0 text-[#8B95A1]" size={18} />
        </button>
        <button type="button" onClick={() => { setAddSheetOpen(false); setLocation("/register") }} className="flex min-h-[76px] w-full items-center gap-3.5 rounded-2xl border-0 bg-[#F2F4F6] p-4 text-left text-[#191F28]">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-[13px] bg-[#E8F3FF] text-[#3182F6]"><PenLine size={22} /></span>
          <span><strong className="block text-[15px]">직접 등록하고 QR 발급받기</strong><span className="mt-1 block text-xs text-[#8B95A1]">소지품을 등록하고 인쇄용 QR을 바로 만들어요</span></span>
          <ChevronRight className="ml-auto shrink-0 text-[#8B95A1]" size={18} />
        </button>
      </section>
    </div>}
  </>
}
