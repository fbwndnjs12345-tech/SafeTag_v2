import { useLocation } from "wouter"
import type { ReactNode } from "react"
import { Sidebar } from "@/components/layout/sidebar"
import { MobileNav } from "@/components/layout/mobile-nav"
import { TopNav } from "@/components/layout/top-nav"

export default function DashboardLayout({ children }: { children: ReactNode }) {
  const [location] = useLocation()

  return (
    <div className="dashboard-shell flex min-h-[100dvh] bg-background">
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <TopNav />
        <main className="dashboard-main min-w-0 flex-1 px-3 py-5 pb-[calc(5rem+env(safe-area-inset-bottom))] sm:px-4 md:px-6 md:py-7 md:pb-7 lg:px-8">
          <div key={location} className="mx-auto w-full max-w-7xl dashboard-route-transition">{children}</div>
        </main>
      </div>
      <MobileNav />
    </div>
  )
}
