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
      className="fixed inset-x-0 bottom-0 z-50 border-t border-border bg-card md:hidden"
      style={{
        paddingBottom: "env(safe-area-inset-bottom)",
        WebkitTransform: "translateZ(0)",
      }}
    >
      <div className="flex min-w-0 items-center justify-around px-1 py-2">
        {navItems.map((item) => {
          const active = isActive(item.href, item.exact)
          const Icon = item.icon
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex min-w-0 flex-1 flex-col items-center gap-1 rounded-2xl px-1 py-2 transition-all",
                active
                  ? "text-primary"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <div
                className={cn(
                  "flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl transition-all",
                  active && "bg-primary/10"
                )}
              >
                <Icon className={cn("h-5 w-5", active && "text-primary")} />
              </div>
              <span
                className={cn(
                  "max-w-full whitespace-nowrap text-center text-[10px] font-medium leading-tight",
                  active && "text-primary"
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
