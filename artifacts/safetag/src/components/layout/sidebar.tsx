import { Link, useLocation } from "wouter"
import { LayoutDashboard, Package, Settings, MessageCircle, ShoppingBag, ChevronLeft, ChevronRight } from "lucide-react"
import { cn } from "@/lib/utils"
import { useAuth } from "@/hooks/use-auth"
import { useItems } from "@/hooks/use-items"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { useState } from "react"
import { SafeTagLogo } from "@/components/ui/safetag-logo"
import { getUserDisplayName } from "@/lib/user-display"

const navItems = [
  { href: "/dashboard", label: "대시보드", icon: LayoutDashboard, exact: true },
  { href: "/dashboard/items", label: "내 물건", icon: Package },
  { href: "/dashboard/messages", label: "메시지", icon: MessageCircle },
  { href: "/qr-order", label: "QR 스티커 구매", icon: ShoppingBag },
  { href: "/dashboard/settings", label: "설정", icon: Settings },
]

export function Sidebar() {
  const [pathname] = useLocation()
  const [collapsed, setCollapsed] = useState(false)
  const { user } = useAuth()
  const { data: items = [], isLoading: isItemsLoading } = useItems()
  const displayName = getUserDisplayName(user)
  const avatarUrl = user?.user_metadata?.avatar_url as string | undefined
  const isActive = (href: string, exact?: boolean) =>
    exact ? pathname === href : pathname.startsWith(href)

  return (
    <aside
      className={cn(
        "hidden lg:flex h-[100dvh] max-h-[100dvh] min-h-0 sticky top-0 flex-col overflow-hidden border-r border-border/80 bg-card transition-[width] duration-200 ease-out z-30",
        collapsed ? "w-[76px]" : "w-[248px]"
      )}
    >
      <div className={cn("flex h-[76px] shrink-0 items-center gap-3 border-b border-border/70 px-5", collapsed && "justify-center px-2")}>
        <SafeTagLogo className="h-10 w-10 shrink-0 rounded-xl bg-background p-1 shadow-sm" />
        {!collapsed && (
          <div className="min-w-0">
            <span className="block text-lg font-bold tracking-tight text-foreground">SafeTag</span>
            <span className="block text-xs text-muted-foreground">내 물건을 안전하게</span>
          </div>
        )}
      </div>

      <nav className="min-h-0 flex-1 space-y-1 overflow-y-auto px-3 py-5" aria-label="주요 메뉴">
        {!collapsed && <p className="px-3 pb-2 text-[11px] font-semibold tracking-[.12em] text-muted-foreground">WORKSPACE</p>}
        {navItems.map((item) => {
          const active = isActive(item.href, item.exact)
          const Icon = item.icon
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              title={collapsed ? item.label : undefined}
              className={cn(
                "group relative flex min-h-11 items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-inset",
                active
                  ? "bg-primary/10 font-semibold text-primary"
                  : "font-medium text-muted-foreground hover:bg-muted/80 hover:text-foreground",
                collapsed && "justify-center px-2"
              )}
            >
              {active && <span className="absolute inset-y-2 left-0 w-[3px] rounded-full bg-primary" aria-hidden="true" />}
              <Icon className="h-[19px] w-[19px] shrink-0" strokeWidth={active ? 2.25 : 1.9} aria-hidden="true" />
              {!collapsed && <span className="min-w-0 flex-1 whitespace-nowrap">{item.label}</span>}
              {!collapsed && item.label === "내 물건" && (
                <Badge variant="secondary" className="shrink-0 rounded-md px-2 py-0.5 text-xs tabular-nums">
                  {isItemsLoading ? "…" : items.length}
                </Badge>
              )}
            </Link>
          )
        })}
      </nav>

      <div className="shrink-0 border-t border-border/70 p-3">
        <Link
          href="/dashboard/settings"
          title={collapsed ? displayName : undefined}
          className={cn(
            "flex min-w-0 items-center gap-3 rounded-xl p-2 transition-colors hover:bg-muted/80",
            collapsed && "justify-center"
          )}
        >
          <Avatar className="h-9 w-9 shrink-0">
            <AvatarImage src={avatarUrl} />
            <AvatarFallback className="bg-primary/10 text-xs font-semibold text-primary">{displayName.slice(0, 2)}</AvatarFallback>
          </Avatar>
          {!collapsed && (
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-foreground">{displayName}</p>
              <p className="truncate text-xs text-muted-foreground">{user?.email}</p>
            </div>
          )}
        </Link>
        <Button
          variant="ghost"
          size="sm"
          aria-label={collapsed ? "사이드바 펼치기" : "사이드바 접기"}
          className={cn("mt-2 h-9 w-full rounded-lg text-muted-foreground hover:text-foreground", collapsed ? "justify-center px-2" : "justify-start gap-2")}
          onClick={() => setCollapsed((value) => !value)}
        >
          {collapsed ? <ChevronRight className="h-4 w-4" /> : <><ChevronLeft className="h-4 w-4" /><span>메뉴 접기</span></>}
        </Button>
      </div>
    </aside>
  )
}
