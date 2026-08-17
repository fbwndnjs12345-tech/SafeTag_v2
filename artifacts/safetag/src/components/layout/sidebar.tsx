
import { Link, useLocation } from "wouter"
import {
  LayoutDashboard, Package, PlusCircle, Settings, QrCode, MessageCircle,
  ChevronLeft, ChevronRight, LogOut, Bell,
} from "lucide-react"
import { cn } from "@/lib/utils"
import { useAuth } from "@/hooks/use-auth"
import { useItems } from "@/hooks/use-items"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { useState } from "react"
import { SafeTagLogo } from "@/components/ui/safetag-logo"

const navItems = [
  { href: "/dashboard", label: "대시보드", icon: LayoutDashboard, exact: true },
  { href: "/dashboard/items", label: "내 물건", icon: Package },
  { href: "/dashboard/messages", label: "메시지", icon: MessageCircle },
  { href: "/dashboard/register", label: "물건 등록", icon: PlusCircle },
  { href: "/dashboard/settings", label: "설정", icon: Settings },
]

export function Sidebar() {
  const [pathname] = useLocation()
  const [collapsed, setCollapsed] = useState(false)
  const { user } = useAuth()
  const { data: items = [], isLoading: isItemsLoading } = useItems()
  const displayName = (user?.user_metadata?.full_name as string | undefined) ?? user?.email ?? "사용자"
  const avatarUrl = user?.user_metadata?.avatar_url as string | undefined

  const isActive = (href: string, exact?: boolean) => {
    if (exact) return pathname === href
    return pathname.startsWith(href)
  }

  return (
    <aside
      className={cn(
        "hidden md:flex flex-col h-screen sticky top-0 bg-card border-r border-border transition-all duration-300 ease-in-out z-30",
        collapsed ? "w-20" : "w-64"
      )}
    >
      {/* Logo */}
      <div className={cn("flex items-center gap-3 p-5 border-b border-border", collapsed && "justify-center px-3")}>
        <SafeTagLogo className="h-9 w-9 rounded-2xl bg-background p-1 shadow-sm shrink-0" />
        {!collapsed && (
          <span className="text-xl font-bold text-foreground">SafeTag</span>
        )}
      </div>

      {/* Nav */}
      <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
        {navItems.map((item) => {
          const active = isActive(item.href, item.exact)
          const Icon = item.icon
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex items-center gap-3 rounded-2xl px-3 py-3 text-sm font-medium transition-all duration-150",
                active
                  ? "bg-primary text-white shadow-soft"
                  : "text-muted-foreground hover:bg-accent hover:text-foreground",
                collapsed && "justify-center px-3"
              )}
              title={collapsed ? item.label : undefined}
            >
              <Icon className="h-5 w-5 shrink-0" />
              {!collapsed && <span>{item.label}</span>}
              {!collapsed && item.label === "내 물건" && (
                <Badge variant="muted" className="ml-auto text-xs py-0.5 px-2">{isItemsLoading ? "…" : items.length}</Badge>
              )}
            </Link>
          )
        })}
      </nav>

      {/* User + Collapse */}
      <div className="p-3 border-t border-border space-y-2">
        <Link
          href="/dashboard/settings"
          className={cn(
            "flex items-center gap-3 rounded-2xl p-2.5 hover:bg-accent transition-colors",
            collapsed && "justify-center"
          )}
        >
          <Avatar className="h-8 w-8 shrink-0">
            <AvatarImage src={avatarUrl} />
            <AvatarFallback>{displayName.slice(0, 2)}</AvatarFallback>
          </Avatar>
          {!collapsed && (
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold truncate">{displayName}</p>
              <p className="text-xs text-muted-foreground truncate">{user?.email}</p>
            </div>
          )}
        </Link>
        <Button
          variant="ghost"
          size="sm"
          className={cn("w-full text-muted-foreground hover:text-foreground", collapsed ? "justify-center px-2" : "justify-start gap-2")}
          onClick={() => setCollapsed(!collapsed)}
        >
          {collapsed ? <ChevronRight className="h-4 w-4" /> : (
            <>
              <ChevronLeft className="h-4 w-4" />
              <span>접기</span>
            </>
          )}
        </Button>
      </div>
    </aside>
  )
}
