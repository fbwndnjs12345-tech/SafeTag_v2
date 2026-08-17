import { Link, useLocation } from "wouter"
import { LayoutDashboard, Users, Package, ScanLine, MessageSquare, Settings, LogOut, Menu, X, ShieldCheck } from "lucide-react"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import { SafeTagLogo } from "@/components/ui/safetag-logo"
import { useAdminAuth } from "@/hooks/use-admin-auth"

const navItems = [
  { href: "/admin", label: "Dashboard", icon: LayoutDashboard },
  { href: "/admin/users", label: "사용자", icon: Users },
  { href: "/admin/items", label: "물품", icon: Package },
  { href: "/admin/scans", label: "스캔 기록", icon: ScanLine },
  { href: "/admin/messages", label: "메시지", icon: MessageSquare },
  { href: "/admin/admins", label: "관리자 관리", icon: ShieldCheck },
  { href: "/admin/settings", label: "설정", icon: Settings },
]

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const [location] = useLocation()
  const { user, signOut } = useAdminAuth()
  const [mobileOpen, setMobileOpen] = useState(false)

  const logout = async () => {
    await signOut()
    window.location.assign(`${import.meta.env.BASE_URL}admin/login`)
  }

  return (
    <div className="min-h-screen bg-muted/30 text-foreground">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 border-r border-border bg-background md:flex md:flex-col">
        <div className="flex h-16 items-center gap-2 border-b border-border px-5">
          <SafeTagLogo className="h-9 w-9 rounded-2xl bg-background p-1 shadow-sm" />
          <div><p className="font-bold leading-tight">SafeTag</p><p className="text-xs text-muted-foreground">Admin</p></div>
        </div>
        <nav className="flex-1 space-y-1 overflow-y-auto p-3">
          {navItems.map(({ href, label, icon: Icon }) => {
            const active = href === "/admin" ? location === "/admin" : location.startsWith(href)
            return <Link key={href} href={href} className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${active ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground"}`}><Icon className="h-4 w-4 shrink-0" />{label}</Link>
          })}
        </nav>
        <div className="border-t border-border p-3">
          <div className="mb-2 truncate px-3 text-xs text-muted-foreground">{user?.email}</div>
          <Button variant="ghost" className="w-full justify-start gap-3" onClick={logout}><LogOut className="h-4 w-4 shrink-0" />로그아웃</Button>
        </div>
      </aside>

      {mobileOpen && <div className="fixed inset-0 z-40 bg-black/30 md:hidden" onClick={() => setMobileOpen(false)} />}
      <aside className={`fixed inset-y-0 left-0 z-50 flex w-[min(18rem,calc(100vw-1rem))] flex-col border-r border-border bg-background transition-transform md:hidden ${mobileOpen ? "translate-x-0" : "-translate-x-full"}`}>
        <div className="flex h-16 shrink-0 items-center justify-between border-b border-border px-5">
          <div className="flex min-w-0 items-center gap-2"><SafeTagLogo className="h-9 w-9 shrink-0 rounded-2xl bg-background p-1 shadow-sm" /><div><p className="font-bold">SafeTag</p><p className="text-xs text-muted-foreground">Admin</p></div></div>
          <Button variant="ghost" size="icon" onClick={() => setMobileOpen(false)}><X className="h-5 w-5" /></Button>
        </div>
        <nav className="min-h-0 flex-1 space-y-1 overflow-y-auto p-3 pb-[calc(1rem+env(safe-area-inset-bottom))]">
          {navItems.map(({ href, label, icon: Icon }) => <Link key={href} href={href} onClick={() => setMobileOpen(false)} className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium ${location === href || (href !== "/admin" && location.startsWith(href)) ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted"}`}><Icon className="h-4 w-4 shrink-0" />{label}</Link>)}
        </nav>
      </aside>

      <div className="min-w-0 md:pl-64">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-border bg-background/95 px-4 backdrop-blur md:px-6">
          <Button variant="ghost" size="icon" className="md:hidden" onClick={() => setMobileOpen(true)}><Menu className="h-5 w-5" /></Button>
          <div className="ml-auto hidden max-w-[60%] truncate text-sm text-muted-foreground md:block">{user?.email}</div>
        </header>
        <main className="mx-auto max-w-7xl min-w-0 p-4 pb-[calc(5rem+env(safe-area-inset-bottom))] md:p-6 md:pb-6 lg:p-8">{children}</main>
      </div>
    </div>
  )
}
