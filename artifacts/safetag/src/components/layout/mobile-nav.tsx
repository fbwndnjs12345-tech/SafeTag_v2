import { Link, useLocation } from "wouter"
import { Package, MessageCircle, Settings } from "lucide-react"
import { useOwnerMessageConversations } from "@/hooks/use-items"

const tabs = [
  { href: "/dashboard", label: "내 소지품", Icon: Package },
  { href: "/dashboard/messages", label: "메시지", Icon: MessageCircle },
  { href: "/dashboard/settings", label: "마이페이지", Icon: Settings },
]

export function MobileNav() {
  const [pathname] = useLocation()
  const { data: conversations = [] } = useOwnerMessageConversations()
  const unreadCount = conversations.reduce((total, conversation) => total + conversation.unreadCount, 0)
  return (
    <nav aria-label="주요 메뉴" style={{ position: "fixed", bottom: 0, left: 0, right: 0, zIndex: 50, backgroundColor: "rgba(255,255,255,.97)", borderTop: "1px solid #E5E8EB", paddingBottom: "env(safe-area-inset-bottom)", boxSizing: "border-box" }}>
      <div style={{ maxWidth: 480, width: "100%", height: 58, margin: "0 auto", display: "flex", flexDirection: "row", alignItems: "center", justifyContent: "space-around" }}>
        {tabs.map(({ href, label, Icon }) => {
          const active = href === "/dashboard" ? pathname === href || pathname.startsWith("/dashboard/items") || pathname.startsWith("/dashboard/register") : pathname.startsWith(href)
          return (
            <Link key={href} href={href} aria-current={active ? "page" : undefined} style={{ flex: 1, height: "100%", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 4, color: active ? "#191F28" : "#8B95A1", textDecoration: "none", minWidth: 0 }}>
              <span style={{ width: 22, height: 22, display: "block", position: "relative" }}>
                <Icon style={{ width: 22, height: 22, display: "block" }} strokeWidth={active ? 2.2 : 1.75} />
                {href === "/dashboard/messages" && unreadCount > 0 && <span style={{ position: "absolute", top: -5, right: -9, minWidth: 16, height: 16, padding: "0 4px", borderRadius: 9999, backgroundColor: "#F04452", color: "#FFFFFF", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 9, fontWeight: 700, boxSizing: "border-box" }}>{unreadCount > 99 ? "99+" : unreadCount}</span>}
              </span>
              <span style={{ fontSize: 11, fontWeight: active ? 700 : 500, lineHeight: 1 }}>{label}</span>
            </Link>
          )
        })}
      </div>
    </nav>
  )
}