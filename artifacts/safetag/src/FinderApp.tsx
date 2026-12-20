import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { ThemeProvider } from "next-themes"
import { Route, Switch } from "wouter"
import { Suspense, lazy } from "react"
import { LanguageProvider } from "@/lib/language"

const ScanPage = lazy(() => import("@/pages/scan"))
const ScanContactPage = lazy(() => import("@/pages/scan-contact"))
const OrganizationScanPage = lazy(() => import("@/pages/organization-scan"))
const queryClient = new QueryClient({ defaultOptions: { queries: { retry: 1, refetchOnReconnect: true } } })

export default function FinderApp() {
  return <QueryClientProvider client={queryClient}><ThemeProvider attribute="class" defaultTheme="light" enableSystem><LanguageProvider syncUserLanguage={false}><Suspense fallback={<div role="status" className="min-h-[100dvh] p-6 text-sm text-[#475467]">화면을 불러오는 중…</div>}><Switch>
    <Route path="/scan/:qrToken/chat" component={ScanContactPage} />
    <Route path="/scan/:qrToken/contact" component={ScanContactPage} />
    <Route path="/scan/:qrToken" component={ScanPage} />
    <Route path="/scan" component={ScanPage} />
    <Route path="/organization-scan/:token" component={OrganizationScanPage} />
  </Switch></Suspense></LanguageProvider></ThemeProvider></QueryClientProvider>
}
