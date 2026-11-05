import { Link, useLocation } from "wouter"
import { LayoutDashboard, Package, Settings, MessageCircle, ShoppingBag } from "lucide-react"
import { cn } from "@/lib/utils"

const navItems = [
  { href: "/dashboard", label: "홈", icon: LayoutDashboard, exact: true },
  { href: "/dashboard/items", label: "내 물건", icon: Package },
  { href: "/dashboard/messages", label: "메시지", icon: MessageCircle },
  { href: "/qr-order", label: "QR 구매", icon: ShoppingBag },
  { href: "/dashboard/settings", label: "설정", icon: Settings },
]

export function MobileNav() {
  const [pathname] = useLocation()
  const isActive = (href: string, exact?: boolean) =>
    exact ? pathname === href : pathname.startsWith(href)

  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-50 border-t border-border/80 bg-card/95 shadow-[0_-8px_28px_hsl(var(--foreground)/0.045)] backdrop-blur-xl lg:hidden"
      aria-label="모바일 주요 메뉴"
      style={{ paddingBottom: "env(safe-area-inset-bottom)", WebkitTransform: "translateZ(0)" }}
    >
      <div className="mx-auto flex w-full min-w-0 max-w-xl items-stretch justify-between gap-1 px-2 pb-1.5 pt-2">
        {navItems.map((item) => {
          const active = isActive(item.href, item.exact)
          const Icon = item.icon
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-xl px-1 py-1.5 text-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-inset",
                active ? "text-primary" : "text-muted-foreground hover:bg-muted/70 hover:text-foreground"
              )}
            >
              <span
                className={cn(
                  "flex h-8 min-w-10 items-center justify-center rounded-full px-3 transition-colors",
                  active && "bg-primary/10"
                )}
              >
                <Icon className="h-[19px] w-[19px]" strokeWidth={active ? 2.3 : 1.9} aria-hidden="true" />
              </span>
              <span className={cn("max-w-full whitespace-nowrap text-[11px] leading-4", active ? "font-semibold" : "font-medium")}>
                {item.label}
              </span>
            </Link>
          )
        })}
      </div>
    </nav>
  )
}
