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
      className="fixed inset-x-0 bottom-0 z-50 border-t border-[#F2F4F6] bg-white lg:hidden"
      aria-label="모바일 주요 메뉴"
      style={{ paddingBottom: "env(safe-area-inset-bottom)", WebkitTransform: "translateZ(0)" }}
    >
      <div className="mx-auto flex h-[60px] w-full min-w-0 max-w-lg items-center justify-around px-4">
        {navItems.map((item) => {
          const active = isActive(item.href, item.exact)
          const Icon = item.icon
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex h-full min-w-0 flex-1 flex-col items-center justify-center gap-0.5 px-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3182F6]",
                active ? "text-[#3182F6]" : "text-[#8B95A1] hover:text-[#191F28]",
              )}
            >
              <span className="relative flex h-7 w-9 items-center justify-center">
                <Icon className="h-[19px] w-[19px]" aria-hidden="true" />
                {item.href === "/dashboard/messages" && unreadCount > 0 && (
                  <span className="absolute right-1 top-0 h-2 w-2 rounded-full bg-[#F04452] ring-2 ring-white" aria-label={`읽지 않은 메시지 ${unreadCount}개`} />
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
