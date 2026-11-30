import { Link, useLocation } from "wouter"
import { House, Package, Plus, MessageCircle, UserRound } from "lucide-react"
import { useTheme } from "next-themes"
import { useOwnerMessageConversations } from "@/hooks/use-items"
import { useLanguage } from "@/lib/language"

export function MobileNav() {
  const [pathname] = useLocation()
  const { data: conversations = [] } = useOwnerMessageConversations()
  const { resolvedTheme } = useTheme()
  const { language } = useLanguage()
  const isDark = resolvedTheme === "dark"
  const unreadCount = conversations.reduce((total, conversation) => total + conversation.unreadCount, 0)
  const tabs = [
    { href: "/dashboard", label: language === "en" ? "Home" : "홈", Icon: House },
    { href: "/items", label: language === "en" ? "Items" : "소지품", Icon: Package },
    { href: "/register", label: "", Icon: Plus, action: true },
    { href: "/messages", label: language === "en" ? "Messages" : "메시지", Icon: MessageCircle },
    { href: "/settings", label: language === "en" ? "Settings" : "설정", Icon: UserRound },
  ]
  const activeFor = (href: string) => href === "/dashboard"
    ? pathname === "/dashboard" || pathname === "/home"
    : href === "/items"
      ? pathname.startsWith("/items")
      : href === "/register"
        ? pathname === href
        : pathname.startsWith(href)
  if (pathname === "/activity") return null
  return <>
    
    <nav aria-label={language === "en" ? "Main navigation" : "주요 메뉴"} style={{ position: "fixed", bottom: 0, left: 0, right: 0, zIndex: 50, backgroundColor: isDark ? "#17171C" : "#FFFFFF", borderTop: isDark ? "1px solid #2C2C35" : "1px solid #E5E8EB", paddingBottom: "env(safe-area-inset-bottom)", overscrollBehaviorY: "auto", boxSizing: "border-box" }}>
      <div style={{ maxWidth: 480, width: "100%", margin: "0 auto", height: 60, display: "flex", flexDirection: "row", alignItems: "center", justifyContent: "center", padding: "0 4px", boxSizing: "border-box" }}>
        {tabs.map(({ href, label, Icon, action }) => {
          const active = activeFor(href)
          if (action) return <Link key={href} href={href} aria-label={language === "en" ? "Register item" : "물건 등록"} style={{ flex: "1 1 0", height: "100%", display: "flex", flexDirection: "row", alignItems: "center", justifyContent: "center", minWidth: 0, textDecoration: "none" }}>
            <span style={{ width: "38px", height: "38px", borderRadius: "9999px", backgroundColor: "#3182F6", color: "#FFFFFF", display: "flex", alignItems: "center", justifyContent: "center", boxShadow: "0 2px 8px rgba(49, 130, 246, 0.35)" }}><Icon style={{ width: 20, height: 20 }} strokeWidth={2.4} /></span>
          </Link>
          return <Link key={href} href={href} aria-current={active ? "page" : undefined} style={{ flex: 1, height: "100%", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 3, minWidth: 0, color: active ? (isDark ? "#F4F4F6" : "#191F28") : (isDark ? "#858590" : "#8B95A1"), textDecoration: "none" }}>
            <span style={{ width: 20, height: 20, display: "block", position: "relative" }}>
              <Icon style={{ width: 20, height: 20, display: "block" }} strokeWidth={active ? 2.2 : 1.7} />
              {href === "/messages" && unreadCount > 0 && <span style={{ position: "absolute", top: -5, right: -9, minWidth: 15, height: 15, padding: "0 4px", borderRadius: 9999, backgroundColor: "#F04452", color: "#FFFFFF", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 9, fontWeight: 700, boxSizing: "border-box" }}>{unreadCount > 99 ? "99+" : unreadCount}</span>}
            </span>
            <span style={{ fontSize: 10, lineHeight: 1, fontWeight: active ? 700 : 500 }}>{label}</span>
          </Link>
        })}
      </div>
    </nav>
  </>
}
