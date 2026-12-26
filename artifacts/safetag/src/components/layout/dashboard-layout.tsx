import type { ReactNode } from "react"
import { useLocation } from "wouter"
import { MobileNav } from "@/components/layout/mobile-nav"
import { getNavPolicy } from "@/lib/nav-policy"

export default function DashboardLayout({ children }: { children: ReactNode }) {
  const [location] = useLocation()
  const { showNav: shouldShowMobileNav, reserveSpace } = getNavPolicy(location)
  return (
    <div style={{ minHeight: "100dvh", width: "100%", backgroundColor: "#F2F4F6", color: "#191F28", fontFamily: "Pretendard Variable, Pretendard, Inter, sans-serif", WebkitFontSmoothing: "antialiased", boxSizing: "border-box" }}>
      <main id="dashboard-main" style={{ minHeight: "100dvh", paddingBottom: reserveSpace ? "calc(88px + env(safe-area-inset-bottom))" : "24px", boxSizing: "border-box" }}>
        {children}
      </main>
      {shouldShowMobileNav && <MobileNav />}
    </div>
  )
}