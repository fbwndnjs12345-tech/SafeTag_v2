import type { ReactNode } from "react"
import { useLocation } from "wouter"
import { MobileNav } from "@/components/layout/mobile-nav"

function normalizePath(value: string) {
  const path = (value.split(/[?#]/, 1)[0] || "/").replace(/\/+$/, "")
  return path || "/"
}

export default function DashboardLayout({ children }: { children: ReactNode }) {
  const [location] = useLocation()
  const pathname = normalizePath(location)
  const searchParams = new URLSearchParams(window.location.search)
  const isItemDetail = pathname === "/items" && ["item", "edit", "view"].some(key => searchParams.has(key))
  const isMessageDetail = pathname === "/messages" && ["conversation", "conversationId", "conversation_id", "scan", "scanId"].some(key => searchParams.has(key))
  const isFormScreen = pathname === "/register" || pathname === "/items/claim" || pathname === "/settings/profile" ||
    (pathname === "/items" && searchParams.has("edit"))
  const shouldShowMobileNav = !isFormScreen && !isItemDetail && !isMessageDetail
  return (
    <div style={{ minHeight: "100dvh", width: "100%", backgroundColor: "#F2F4F6", color: "#191F28", fontFamily: "Pretendard Variable, Pretendard, Inter, sans-serif", WebkitFontSmoothing: "antialiased", boxSizing: "border-box" }}>
      <main id="dashboard-main" style={{ minHeight: "100dvh", paddingBottom: shouldShowMobileNav ? "calc(128px + env(safe-area-inset-bottom))" : "24px", boxSizing: "border-box" }}>
        {children}
      </main>
      {shouldShowMobileNav && <MobileNav />}
    </div>
  )
}