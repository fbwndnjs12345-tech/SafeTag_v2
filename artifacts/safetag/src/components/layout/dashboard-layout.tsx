import { useLocation } from "wouter"
import type { ReactNode } from "react"
import { Sidebar } from "@/components/layout/sidebar"
import { MobileNav } from "@/components/layout/mobile-nav"
import { TopNav } from "@/components/layout/top-nav"
import { MobileSupportButton } from "@/components/layout/mobile-support-button"

export default function DashboardLayout({ children }: { children: ReactNode }) {
  const [location] = useLocation()
  const isHomeDashboard = location === "/dashboard"

  return (
    <div className="dashboard-shell flex h-[100dvh] max-h-[100dvh] overflow-hidden bg-background">
      <a href="#dashboard-main" className="sr-only z-[100] rounded-md bg-background px-4 py-3 font-semibold text-foreground shadow focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">본문으로 건너뛰기</a>
      {!isHomeDashboard && <Sidebar />}
      <div className="flex min-w-0 min-h-0 flex-1 flex-col overflow-hidden">
        {!isHomeDashboard && <TopNav />}
        <main id="dashboard-main" tabIndex={-1} className={`dashboard-main min-w-0 min-h-0 flex-1 overscroll-contain overflow-y-auto overflow-x-hidden ${isHomeDashboard ? "p-0" : "px-3 pt-4 pb-[calc(5rem+env(safe-area-inset-bottom))] sm:px-4 lg:px-8 lg:py-5 lg:pb-5"}`}>
          <div key={location} className={isHomeDashboard ? "w-full dashboard-route-transition" : "mx-auto w-full max-w-7xl dashboard-route-transition"}>{children}</div>
        </main>
      </div>
      {!isHomeDashboard && <MobileNav />}
      {!isHomeDashboard && <MobileSupportButton />}
    </div>
  )
}
