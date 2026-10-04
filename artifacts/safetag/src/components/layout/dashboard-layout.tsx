import { useLocation } from "wouter"
import type { ReactNode } from "react"
import { Sidebar } from "@/components/layout/sidebar"
import { MobileNav } from "@/components/layout/mobile-nav"
import { TopNav } from "@/components/layout/top-nav"

export default function DashboardLayout({ children }: { children: ReactNode }) {
  const [location] = useLocation()

  return (
    <div className="dashboard-shell flex h-[100dvh] max-h-[100dvh] overflow-hidden bg-background">
      <Sidebar />
      <div className="flex min-w-0 min-h-0 flex-1 flex-col overflow-hidden">
        <TopNav />
        <main className="dashboard-main min-w-0 min-h-0 flex-1 overflow-y-auto overflow-x-hidden px-3 pt-[calc(4rem+env(safe-area-inset-top))] pb-[calc(5rem+env(safe-area-inset-bottom))] sm:px-4 md:px-6 md:py-5 md:pb-5 lg:px-8">
          <div key={location} className="mx-auto w-full max-w-7xl dashboard-route-transition">{children}</div>
        </main>
      </div>
      <MobileNav />
    </div>
  )
}
