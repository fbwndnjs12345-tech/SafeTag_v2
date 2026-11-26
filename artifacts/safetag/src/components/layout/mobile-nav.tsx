import { Link, useLocation } from "wouter"
import { LayoutDashboard, MessageCircle, Settings } from "lucide-react"
import { cn } from "@/lib/utils"
import { useOwnerMessageConversations } from "@/hooks/use-items"

const navItems = [
  { href: "/dashboard", label: "홈", icon: LayoutDashboard, exact: true },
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
      className="fixed inset-x-0 bottom-0 z-50 border-t border-[#F2F4F6] bg-white/95 backdrop-blur-md lg:hidden"
      aria-label="모바일 주요 메뉴"
      style={{ paddingBottom: "env(safe-area-inset-bottom)", WebkitTransform: "translateZ(0)" }}
    >
      <div className="mx-auto flex min-h-[58px] w-full min-w-0 max-w-lg items-center justify-around px-4 py-1.5">
        {navItems.map((item) => {
          const active = isActive(item.href, item.exact)
          const Icon = item.icon
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-xl px-2 py-1 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3182F6] focus-visible:ring-inset",
                active ? "text-[#3182F6]" : "text-[#8B95A1] hover:text-[#191F28]",
              )}
            >
              <span className="relative flex h-8 w-9 items-center justify-center">
                <Icon className="h-[19px] w-[19px]" aria-hidden="true" />
                {item.href === "/dashboard/messages" && unreadCount > 0 && (
                  <span className="absolute right-0 top-0 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#F04452] px-1 text-[9px] font-bold text-white">
                    {unreadCount > 9 ? "9+" : unreadCount}
                  </span>
                )}
              </span>
              <span className={cn("max-w-full whitespace-nowrap text-center text-[11px] leading-4", active ? "font-bold" : "font-medium")}>
                {item.label}
              </span>
            </Link>
          )
        })}
      </div>
    </nav>
  )
}
