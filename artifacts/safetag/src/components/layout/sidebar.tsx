import { Link, useLocation } from "wouter"
import { LayoutDashboard, Package, Settings, MessageCircle, ShoppingBag, ChevronLeft, ChevronRight, LifeBuoy } from "lucide-react"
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
  const isActive = (href: string, exact?: boolean) => exact ? pathname === href : pathname.startsWith(href)

  return (
    <aside className={cn("safetag-sidebar sticky top-0 z-30 hidden h-[100dvh] max-h-[100dvh] min-h-0 shrink-0 flex-col overflow-hidden border-r border-border/70 bg-card transition-[width] duration-200 ease-out lg:flex", collapsed ? "w-[76px]" : "w-[252px]")}>
      <div className={cn("flex h-[76px] shrink-0 items-center gap-3 border-b border-border/70 px-5", collapsed && "justify-center px-2")}>
        <Link href="/dashboard" className="flex min-w-0 items-center gap-3 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
          <SafeTagLogo className="h-10 w-10 shrink-0 rounded-[14px] bg-background p-1 shadow-sm" />
          {!collapsed && <span className="text-[19px] font-extrabold tracking-tight text-foreground">SafeTag</span>}
        </Link>
      </div>

      <div className={cn("px-4 pb-2 pt-6", collapsed && "px-2")}>
        {!collapsed && <p className="px-3 text-[10px] font-bold uppercase tracking-[.18em] text-muted-foreground">Workspace</p>}
      </div>
      <nav className="min-h-0 flex-1 space-y-1 overflow-y-auto px-3 pb-4" aria-label="주요 메뉴">
        {navItems.map((item) => {
          const active = isActive(item.href, item.exact)
          const Icon = item.icon
          return (
            <Link key={item.href} href={item.href} aria-current={active ? "page" : undefined} className={cn(
              "group relative flex min-h-11 items-center gap-3 rounded-xl px-3 py-2.5 text-left text-[13px] font-semibold transition-all duration-150",
              active ? "bg-primary/10 text-primary" : "text-muted-foreground hover:bg-accent/80 hover:text-foreground",
              collapsed && "justify-center px-2"
            )} title={collapsed ? item.label : undefined}>
              {active && <span className="absolute bottom-2 left-0 top-2 w-[3px] rounded-r-full bg-primary" aria-hidden="true" />}
              <Icon className="h-[18px] w-[18px] shrink-0" strokeWidth={active ? 2.2 : 1.8} />
              {!collapsed && <span className="min-w-0 flex-1 whitespace-nowrap">{item.label}</span>}
              {!collapsed && item.label === "내 물건" && <Badge variant="secondary" className={cn("shrink-0 rounded-md px-1.5 py-0 text-[10px]", active && "bg-primary/10 text-primary")}>{isItemsLoading ? "…" : items.length}</Badge>}
            </Link>
          )
        })}
      </nav>

      {!collapsed && (
        <div className="mx-4 mb-3 rounded-xl border border-border/70 bg-muted/30 p-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-foreground"><LifeBuoy className="h-4 w-4 text-primary" /> 도움이 필요하신가요?</div>
          <p className="mt-1.5 text-[11px] leading-4 text-muted-foreground">고객센터에서 도움을 확인하세요.</p>
          <Link href="/support" className="mt-2 inline-flex items-center text-xs font-bold text-primary hover:underline">고객센터 바로가기</Link>
        </div>
      )}

      <div className="shrink-0 border-t border-border/70 p-3">
        <Link href="/dashboard/settings" className={cn("flex min-w-0 items-center gap-2.5 rounded-xl p-2 transition-colors hover:bg-accent/70", collapsed && "justify-center")}>
          <Avatar className="h-9 w-9 shrink-0 ring-2 ring-background"><AvatarImage src={avatarUrl} /><AvatarFallback>{displayName.slice(0, 2)}</AvatarFallback></Avatar>
          {!collapsed && <div className="min-w-0 flex-1"><p className="truncate text-[13px] font-bold">{displayName}</p><p className="truncate text-[11px] text-muted-foreground">{user?.email}</p></div>}
        </Link>
        <Button variant="ghost" size="sm" aria-label={collapsed ? "사이드바 펼치기" : "사이드바 접기"} className={cn("mt-1 h-8 w-full rounded-lg text-muted-foreground hover:text-foreground", collapsed ? "justify-center px-2" : "justify-start gap-2")} onClick={() => setCollapsed(!collapsed)}>
          {collapsed ? <ChevronRight className="h-4 w-4" /> : <><ChevronLeft className="h-4 w-4" /><span className="text-xs">메뉴 접기</span></>}
        </Button>
      </div>
    </aside>
  )
}
