import type { ReactNode } from "react"
import { useLocation } from "wouter"
import { MobileNav } from "@/components/layout/mobile-nav"

export default function DashboardLayout({ children }: { children: ReactNode }) {
  const [location] = useLocation()
  const isFormScreen = location === "/register" || location === "/items/claim" || location === "/settings/profile" ||
    (location === "/items" && new URLSearchParams(window.location.search).has("edit"))
  return (
    <div style={{ minHeight: "100dvh", width: "100%", backgroundColor: "#F2F4F6", color: "#191F28", fontFamily: "Pretendard Variable, Pretendard, Inter, sans-serif", WebkitFontSmoothing: "antialiased", boxSizing: "border-box" }}>
      <main id="dashboard-main" style={{ minHeight: "100dvh", paddingBottom: isFormScreen ? "110px" : "calc(76px + env(safe-area-inset-bottom))", boxSizing: "border-box" }}>
        {children}
      </main>
      {!isFormScreen && <MobileNav />}
    </div>
  )
}