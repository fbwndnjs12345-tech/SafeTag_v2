import { Link, useLocation } from "wouter"
import { LayoutDashboard, Users, Package, ScanLine, MessageSquare, Settings, LogOut, Menu, X, ShieldCheck, Wrench, QrCode, ShoppingCart, Flag, ScrollText } from "lucide-react"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import { SafeTagLogo } from "@/components/ui/safetag-logo"
import { useAdminAuth } from "@/hooks/use-admin-auth"
import { useAdminPermissions, type AdminPermission } from "@/hooks/use-admin-permissions"

const navGroups = [
  { label: "운영", items: [
    { href: "/admin", label: "대시보드", icon: LayoutDashboard, permission: "dashboard.view" as AdminPermission },
    { href: "/admin/users", label: "사용자", icon: Users, permission: "users.view" as AdminPermission },
    { href: "/admin/items", label: "물품", icon: Package, permission: "items.view" as AdminPermission },
    { href: "/admin/scans", label: "스캔 분석", icon: ScanLine, permission: "scans.view" as AdminPermission },
    { href: "/admin/qr-stickers", label: "QR 자산", icon: QrCode, permission: "qr.view" as AdminPermission },
    { href: "/admin/orders", label: "주문 · 배송", icon: ShoppingCart, permission: "orders.view" as AdminPermission },
  ]},
  { label: "고객 대응", items: [
    { href: "/admin/support", label: "고객센터", icon: MessageSquare, permission: "messages.manage" as AdminPermission },
    { href: "/admin/reports", label: "신고", icon: Flag, permission: "reports.view" as AdminPermission },
    { href: "/admin/messages", label: "메시지", icon: MessageSquare, permission: "messages.view" as AdminPermission },
  ]},
  { label: "시스템", items: [
    { href: "/admin/maintenance", label: "서비스 상태", icon: Wrench, permission: "maintenance.view" as AdminPermission },
    { href: "/admin/audit-logs", label: "감사 로그", icon: ScrollText, permission: "audit.view" as AdminPermission },
    { href: "/admin/admins", label: "관리자", icon: ShieldCheck, permission: "admins.view" as AdminPermission },
    { href: "/admin/settings", label: "설정", icon: Settings, permission: "settings.view" as AdminPermission },
  ]},
]

const navClass = "flex min-h-11 items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const [location] = useLocation()
  const { user, signOut } = useAdminAuth()
  const { hasPermission } = useAdminPermissions()
  const [mobileOpen, setMobileOpen] = useState(false)

  const logout = async () => {
    await signOut()
    window.location.assign(`${import.meta.env.BASE_URL}admin/login`)
  }

  return (
    <div className="admin-shell min-h-screen bg-muted/30 text-foreground">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[232px] border-r border-border bg-background md:flex md:flex-col">
        <div className="flex h-16 shrink-0 items-center gap-2 border-b border-border/70 px-5">
          <SafeTagLogo className="h-9 w-9 rounded-2xl bg-background p-1 shadow-sm" />
          <div className="min-w-0"><p className="text-lg font-bold leading-tight">SafeTag</p><p className="text-xs text-muted-foreground">Admin</p></div>
        </div>
        <nav aria-label="관리자 메뉴" className="flex-1 space-y-1 overflow-y-auto p-3">
          {navGroups.map((group) => <div key={group.label} className="pt-4 first:pt-0"><p className="px-3 pb-2 text-[11px] font-semibold tracking-wide text-muted-foreground/70">{group.label}</p>{group.items.filter((item) => hasPermission(item.permission)).map(({ href, label, icon: Icon }) => {
            const active = href === "/admin" ? location === "/admin" : location.startsWith(href)
            return <Link key={href} href={href} aria-current={active ? "page" : undefined} className={`${navClass} ${active ? "bg-primary/10 text-primary font-semibold ring-1 ring-primary/10" : "text-muted-foreground hover:bg-muted hover:text-foreground"}`}><Icon className="h-4 w-4 shrink-0" />{label}</Link>
          })}
        </nav>
        <div className="border-t border-border p-3">
          <div className="mb-2 truncate px-3 text-xs text-muted-foreground" title={user?.email ?? undefined}>{user?.email}</div>
          <Button variant="ghost" className="min-h-11 w-full justify-start gap-3" onClick={logout}><LogOut className="h-4 w-4 shrink-0" />로그아웃</Button>
        </div>
      </aside>

      {mobileOpen && <div className="fixed inset-0 z-40 bg-black/30 md:hidden" aria-hidden="true" onClick={() => setMobileOpen(false)} />}
      <aside aria-label="모바일 관리자 메뉴" className={`fixed inset-y-0 left-0 z-50 flex w-[min(18rem,calc(100vw-1rem))] flex-col border-r border-border bg-background shadow-xl transition-transform md:hidden ${mobileOpen ? "translate-x-0" : "-translate-x-full"}`}>
        <div className="flex h-16 shrink-0 items-center justify-between border-b border-border px-5">
          <div className="flex min-w-0 items-center gap-2"><SafeTagLogo className="h-9 w-9 shrink-0 rounded-2xl bg-background p-1 shadow-sm" /><div><p className="text-lg font-bold">SafeTag</p><p className="text-xs text-muted-foreground">Admin</p></div></div>
          <Button variant="ghost" size="icon" aria-label="메뉴 닫기" onClick={() => setMobileOpen(false)}><X className="h-5 w-5" /></Button>
        </div>
        <nav className="min-h-0 flex-1 space-y-1 overflow-y-auto p-3 pb-[calc(1rem+env(safe-area-inset-bottom))]">
          {navGroups.flatMap((group) => group.items).filter((item) => hasPermission(item.permission)).map(({ href, label, icon: Icon }) => { const active = location === href || (href !== "/admin" && location.startsWith(href)); return <Link key={href} href={href} onClick={() => setMobileOpen(false)} aria-current={active ? "page" : undefined} className={`${navClass} ${active ? "bg-primary/10 text-primary font-semibold ring-1 ring-primary/10" : "text-muted-foreground hover:bg-muted"}`}><Icon className="h-4 w-4 shrink-0" />{label}</Link> })}
        </nav>
      </aside>

      <div className="min-w-0 md:pl-[232px]">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-border/70 bg-background/90 px-4 shadow-[0_1px_8px_hsl(var(--foreground)/.03)] backdrop-blur-xl md:px-6">
          <Button variant="ghost" size="icon" className="md:hidden" aria-label="메뉴 열기" onClick={() => setMobileOpen(true)}><Menu className="h-5 w-5" /></Button>
          <div className="ml-auto hidden max-w-[60%] min-w-0 truncate text-sm text-muted-foreground md:block" title={user?.email ?? undefined}>{user?.email}</div>
        </header>
        <main className="admin-main mx-auto w-full max-w-7xl min-w-0 p-4 sm:p-5 md:p-7 lg:p-8">{children}</main>
      </div>
    </div>
  )
}
