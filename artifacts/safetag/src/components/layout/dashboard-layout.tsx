import type { ReactNode } from "react"
import { useLocation } from "wouter"
import { MobileNav } from "@/components/layout/mobile-nav"
import { Sidebar } from "@/components/layout/sidebar"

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
    <div className="safetag-dashboard flex min-h-dvh w-full bg-[#F2F4F6] text-[#191F28]">
      <Sidebar />
      <main id="dashboard-main" className={`min-w-0 flex-1 ${shouldShowMobileNav ? "pb-[calc(76px+env(safe-area-inset-bottom))] lg:pb-6" : "pb-6"}`}>
        {children}
      </main>
      {shouldShowMobileNav && <MobileNav />}
    </div>
  )
}
