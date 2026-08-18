import { Link, useLocation } from "wouter"
import { LayoutDashboard, Package, PlusCircle, Settings, MessageCircle } from "lucide-react"
import { cn } from "@/lib/utils"

const navItems = [
  { href: "/dashboard", label: "홈", icon: LayoutDashboard, exact: true },
  { href: "/dashboard/items", label: "내 물건", icon: Package },
  { href: "/dashboard/messages", label: "메시지", icon: MessageCircle },
  { href: "/dashboard/register", label: "등록", icon: PlusCircle },
  { href: "/dashboard/settings", label: "설정", icon: Settings },
]

export function MobileNav() {
  const [pathname] = useLocation()

  const isActive = (href: string, exact?: boolean) => {
    if (exact) return pathname === href
    return pathname.startsWith(href)
  }

  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-50 border-t border-border bg-card/95 shadow-[0_-4px_16px_hsl(var(--foreground)/0.04)] backdrop-blur-md md:hidden"
      aria-label="모바일 주요 메뉴"
      style={{
        paddingBottom: "env(safe-area-inset-bottom)",
        WebkitTransform: "translateZ(0)",
      }}
    >
      <div className="mx-auto flex min-w-0 max-w-lg items-center justify-around px-1 py-1.5">
        {navItems.map((item) => {
          const active = isActive(item.href, item.exact)
          const Icon = item.icon
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-2xl px-1 py-1.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-inset",
                active
                  ? "text-primary"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <span
                className={cn(
                  "flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl",
                  active && "bg-primary/10"
                )}
              >
                <Icon className="h-5 w-5" aria-hidden="true" />
              </span>
              <span
                className={cn(
                  "max-w-full whitespace-nowrap text-center text-[11px] font-medium leading-4",
                  active && "font-semibold text-primary"
                )}
              >
                {item.label}
              </span>
            </Link>
          )
        })}
      </div>
    </nav>
  )
}
