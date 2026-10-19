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
  { href: "/dashboard/settings", label: "설정", icon: Settings }
]

export function Sidebar() {
  const [pathname] = useLocation()
  const [collapsed, setCollapsed] = useState(false)
  const { user } = useAuth()
  const { data: items = [], isLoading: isItemsLoading } = useItems()
  const displayName = getUserDisplayName(user)
  const avatarUrl = user?.user_metadata?.avatar_url as string | undefined

  const isActive = (href: string, exact?: boolean) => exact ? pathname === href : pathname.startsWith(href)

  return (
    <aside className={cn(
      "hidden lg:flex min-h-0 h-[100dvh] max-h-[100dvh] flex-col sticky top-0 overflow-hidden bg-card border-r border-border/70 transition-[width] duration-300 ease-out z-30",
      collapsed ? "w-[68px]" : "w-[232px]"
    )}>
      <div className={cn("flex h-[68px] items-center gap-3 px-4 border-b border-border/60 bg-card", collapsed && "justify-center px-2")}>
        <SafeTagLogo className="h-9 w-9 rounded-xl bg-background p-1 shadow-sm shrink-0" />
        {!collapsed && <span className="text-lg font-bold tracking-tight text-foreground">SafeTag</span>}
      </div>

      <nav className="min-h-0 flex-1 p-2.5 space-y-1 overflow-y-auto" aria-label="주요 메뉴">
        <p className={cn("px-3 pb-2 pt-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground", collapsed && "sr-only")}>메뉴</p>
        {navItems.map((item) => {
          const active = isActive(item.href, item.exact)
          const Icon = item.icon
          return (
            <Link key={item.href} href={item.href} className={cn(
              "group relative flex min-h-11 items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium transition-[background,color,transform] duration-200",
              active ? "bg-primary/[0.09] text-primary before:absolute before:inset-y-2 before:left-0 before:w-[3px] before:rounded-r-full before:bg-primary" : "text-muted-foreground hover:bg-accent/80 hover:text-foreground",
              collapsed && "justify-center px-2"
            )} title={collapsed ? item.label : undefined}>
              <Icon className="h-[18px] w-[18px] shrink-0" />
              {!collapsed && <span className="min-w-0 flex-1 whitespace-nowrap text-left">{item.label}</span>}
              {!collapsed && item.label === "내 물건" && <Badge variant={active ? "secondary" : "muted"} className="shrink-0 px-1.5 py-0 text-[10px]">{isItemsLoading ? "…" : items.length}</Badge>}
            </Link>
          )
        })}
      </nav>

      <div className="shrink-0 space-y-1.5 border-t border-border/60 bg-card p-3">
        <Link href="/dashboard/settings" className={cn("flex min-w-0 items-center gap-2.5 rounded-[10px] p-2 hover:bg-accent transition-colors", collapsed && "justify-center")}>
          <Avatar className="h-8 w-8 shrink-0"><AvatarImage src={avatarUrl} /><AvatarFallback>{displayName.slice(0, 2)}</AvatarFallback></Avatar>
          {!collapsed && <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{displayName}</p><p className="truncate text-[11px] text-muted-foreground">{user?.email}</p></div>}
        </Link>
        <Button variant="ghost" size="sm" className={cn("w-full text-muted-foreground hover:text-foreground", collapsed ? "justify-center px-2" : "justify-start gap-2")} onClick={() => setCollapsed(!collapsed)}>
          {collapsed ? <ChevronRight className="h-4 w-4" /> : <><ChevronLeft className="h-4 w-4" /><span>접기</span></>}
        </Button>
      </div>
    </aside>
  )
}
