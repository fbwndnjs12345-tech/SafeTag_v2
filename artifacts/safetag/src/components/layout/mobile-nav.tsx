import { Link, useLocation } from "wouter"
import { LayoutDashboard, MessageCircle, Settings } from "lucide-react"
import { useOwnerMessageConversations } from "@/hooks/use-items"
import { cn } from "@/lib/utils"

const navItems = [
  { href: "/dashboard", label: "내 소지품", icon: LayoutDashboard, exact: true },
  { href: "/dashboard/messages", label: "메시지", icon: MessageCircle },
  { href: "/dashboard/settings", label: "마이페이지", icon: Settings },
]

export function MobileNav() {
  const [pathname] = useLocation()
  const { data: conversations = [] } = useOwnerMessageConversations()
  const unreadCount = conversations.reduce((total, conversation) => total + conversation.unreadCount, 0)
  const isActive = (href: string, exact?: boolean) => exact ? pathname === href : pathname.startsWith(href)

  return (
    <nav
      className="fixed bottom-0 inset-x-0 z-40 border-t border-[#E5E8EB] bg-white/95 backdrop-blur-md pb-[env(safe-area-inset-bottom)] lg:hidden"
      aria-label="모바일 주요 메뉴"
      style={{ WebkitTransform: "translateZ(0)" }}
    >
      <div className="grid h-[60px] grid-cols-3">
        {navItems.map((item) => {
          const active = isActive(item.href, item.exact)
          const Icon = item.icon
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex h-full min-w-0 flex-col items-center justify-center gap-1 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#3182F6]",
                active ? "font-bold text-[#191F28]" : "font-medium text-[#8B95A1]",
              )}
            >
              <span className="relative flex h-[22px] w-10 items-center justify-center">
                <Icon className={cn("h-[22px] w-[22px]", active ? "fill-current stroke-white" : "fill-none stroke-[#B0B8C1]")} aria-hidden="true" />
                {item.href === "/dashboard/messages" && unreadCount > 0 && (
                  <span className="absolute -right-1 -top-1 min-w-[17px] rounded-full bg-[#F04452] px-1.5 py-0.5 text-center text-[10px] font-bold leading-[14px] text-white">
                    {unreadCount > 99 ? "99+" : unreadCount}
                    <span className="sr-only">읽지 않은 메시지</span>
                  </span>
                )}
              </span>
              <span className="max-w-full whitespace-nowrap text-[11px] leading-4">{item.label}</span>
            </Link>
          )
        })}
      </div>
    </nav>
  )
}
