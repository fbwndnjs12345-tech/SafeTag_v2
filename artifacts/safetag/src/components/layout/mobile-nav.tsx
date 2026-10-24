import { Link, useLocation } from "wouter"
import { LayoutDashboard, Package, Settings, MessageCircle, ShoppingBag } from "lucide-react"
import { cn } from "@/lib/utils"

const navItems = [
  { href: "/dashboard", label: "홈", icon: LayoutDashboard, exact: true },
  { href: "/dashboard/items", label: "물건", icon: Package },
  { href: "/dashboard/messages", label: "메시지", icon: MessageCircle },
  { href: "/qr-order", label: "QR 구매", icon: ShoppingBag },
  { href: "/dashboard/settings", label: "설정", icon: Settings },
]

export function MobileNav() {
  const [pathname] = useLocation()
  const isActive = (href: string, exact?: boolean) => exact ? pathname === href : pathname.startsWith(href)

  return (
    <nav className="safetag-bottom-nav fixed inset-x-0 bottom-0 z-50 border-t border-border/80 bg-background/95 backdrop-blur-xl lg:hidden" aria-label="모바일 주요 메뉴" style={{ paddingBottom: "env(safe-area-inset-bottom)", WebkitTransform: "translateZ(0)" }}>
      <div className="mx-auto flex w-full min-w-0 items-stretch justify-around px-2 pt-2 pb-1">
        {navItems.map((item) => {
          const active = isActive(item.href, item.exact)
          const Icon = item.icon
          return (
            <Link key={item.href} href={item.href} aria-current={active ? "page" : undefined} className={cn(
              "relative flex min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-xl px-1 py-1.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-inset",
              active ? "text-primary" : "text-muted-foreground hover:text-foreground"
            )}>
              <span className={cn("flex h-8 w-10 items-center justify-center rounded-xl transition-colors", active && "bg-primary/10")}><Icon className="h-[19px] w-[19px]" strokeWidth={active ? 2.3 : 1.8} aria-hidden="true" /></span>
              <span className={cn("max-w-full whitespace-nowrap text-center text-[10px] font-medium leading-4 sm:text-[11px]", active && "font-bold text-primary")}>{item.label}</span>
              {active && <span className="absolute top-0 h-0.5 w-5 rounded-full bg-primary" aria-hidden="true" />}
            </Link>
          )
        })}
      </div>
    </nav>
  )
}
