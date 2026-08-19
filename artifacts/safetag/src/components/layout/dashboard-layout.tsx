import type { ReactNode } from "react"
import { Sidebar } from "@/components/layout/sidebar"
import { MobileNav } from "@/components/layout/mobile-nav"
import { TopNav } from "@/components/layout/top-nav"

const pageHeaderStyles = `
.dashboard-page > div:first-child:has(h1) {
  --page-header-gap: clamp(.75rem, 1.5vw, 1.125rem);
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: start;
  gap: var(--page-header-gap);
  min-width: 0;
  margin-bottom: clamp(1rem, 2vw, 1.5rem);
}
.dashboard-page > div:first-child:has(h1) > div:first-child:has(h1) {
  min-width: 0;
}
.dashboard-page > div:first-child:has(h1) h1 {
  margin: 0;
  font-size: clamp(1.375rem, 1.05rem + 1vw, 2rem);
  line-height: 1.15;
  font-weight: 800;
  letter-spacing: -.035em;
  color: hsl(var(--foreground));
}
.dashboard-page > div:first-child:has(h1) h1 + p {
  margin-top: .35rem;
  color: hsl(var(--muted-foreground));
  font-size: .875rem;
  line-height: 1.45;
}
.dashboard-page > div:first-child:has(h1) > p {
  grid-column: 1;
  margin: .35rem 0 0;
  color: hsl(var(--muted-foreground));
  font-size: .875rem;
  line-height: 1.45;
}
.dashboard-page > div:first-child:has(h1) > h1 + p {
  margin-top: .35rem;
}
.dashboard-page > div:first-child:has(h1) > a,
.dashboard-page > div:first-child:has(h1) > div:last-child:not(:first-child) {
  min-width: 0;
}
.dashboard-page > div:first-child:has(h1) > div:last-child:not(:first-child) {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: .5rem;
  flex-wrap: wrap;
}
.dashboard-page > div:first-child:has(h1) > div:last-child:not(:first-child) > * {
  min-width: 0;
}
.dashboard-page > div:first-child:has(h1) > a {
  justify-self: end;
}

@media (max-width: 640px) {
  .dashboard-page > div:first-child:has(h1) {
    grid-template-columns: minmax(0, 1fr);
    gap: .75rem;
    margin-bottom: 1rem;
  }
  .dashboard-page > div:first-child:has(h1) > a,
  .dashboard-page > div:first-child:has(h1) > div:last-child:not(:first-child) {
    justify-self: stretch;
    width: 100%;
  }
  .dashboard-page > div:first-child:has(h1) > div:last-child:not(:first-child) {
    justify-content: stretch;
  }
  .dashboard-page > div:first-child:has(h1) > div:last-child:not(:first-child) > a,
  .dashboard-page > div:first-child:has(h1) > div:last-child:not(:first-child) > button {
    flex: 1 1 0;
  }
  .dashboard-page > div:first-child:has(h1) h1 {
    font-size: 1.375rem;
  }
}
`

export default function DashboardLayout({ children }: { children: ReactNode }) {
  return (
    <div className="dashboard-shell flex min-h-[100dvh] bg-background">
      <style>{pageHeaderStyles}</style>
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <TopNav />
        <main className="min-w-0 flex-1 px-3 py-4 pb-[calc(5rem+env(safe-area-inset-bottom))] sm:px-4 md:px-6 md:py-6 md:pb-6 lg:px-8">
          <div className="dashboard-page mx-auto w-full max-w-7xl">{children}</div>
        </main>
      </div>
      <MobileNav />
    </div>
  )
}
