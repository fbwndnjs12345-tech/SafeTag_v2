import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { ThemeProvider } from "next-themes"
import { Route, Switch, useLocation } from "wouter"
import { Suspense, lazy, useEffect, useState } from "react"
import { LanguageProvider } from "@/lib/language"
import { supabase } from "@/lib/supabase"
import { getServiceFeaturesState } from "@/lib/service-features"

const ScanPage = lazy(() => import("@/pages/scan"))
const ScanContactPage = lazy(() => import("@/pages/scan-contact"))
const OrganizationScanPage = lazy(() => import("@/pages/organization-scan"))
const SupportPage = lazy(() => import("@/pages/support"))
const SupportChatPage = lazy(() => import("@/pages/support-chat"))
const LegalDocumentPage = lazy(async () => ({ default: (await import("@/pages/legal-document")).LegalDocumentPage }))
const queryClient = new QueryClient({ defaultOptions: { queries: { retry: 1, refetchOnReconnect: true } } })
const ALLOW_FINDER_REPORTS_DURING_MAINTENANCE = import.meta.env.VITE_FINDER_ALLOW_REPORT_DURING_MAINTENANCE === "true"

function FinderServiceGate({ children }: { children: React.ReactNode }) {
  const [location] = useLocation()
  const [blocked, setBlocked] = useState<string | null>(null)
  useEffect(() => {
    let active = true
    const pathname = location.split("?")[0]
    const isChat = /\/scan\/[^/]+\/(chat|contact)\/?$/.test(pathname)
    const isSupport = pathname.startsWith("/support")
    const featureKey = isSupport ? "contact_report" : isChat ? "messages" : "qr_scan"
    setBlocked(null)
    void Promise.all([
      supabase.rpc("get_maintenance_state"),
      getServiceFeaturesState(),
    ]).then(([maintenanceResult, features]) => {
      if (!active) return
      const maintenance = maintenanceResult.data as { enabled?: boolean } | null
      if (maintenance?.enabled && !ALLOW_FINDER_REPORTS_DURING_MAINTENANCE) {
        setBlocked("현재 SafeTag 서비스를 점검하고 있습니다. 잠시 후 다시 이용해 주세요.")
        return
      }
      const feature = features[featureKey]
      if (feature?.mode === "OFF") setBlocked(feature.maintenance_message || "현재 이 기능을 점검하고 있습니다. 잠시 후 다시 이용해 주세요.")
    }).catch((error) => {
      console.warn("[SafeTag] Finder service gate check failed; using available page", error)
    })
    return () => { active = false }
  }, [location])
  if (blocked) return <main role="status" className="grid min-h-[100dvh] place-items-center p-6"><section className="max-w-sm text-center"><h1 className="text-lg font-bold">서비스 점검 안내</h1><p className="mt-3 whitespace-pre-line text-sm leading-6 text-[#475467]">{blocked}</p><a href="/" className="mt-5 inline-flex min-h-11 items-center rounded-xl bg-[#1769E8] px-5 text-white">SafeTag 홈으로</a></section></main>
  return <>{children}</>
}

export default function FinderApp() {
  return <QueryClientProvider client={queryClient}><ThemeProvider attribute="class" defaultTheme="light" enableSystem><LanguageProvider syncUserLanguage={false}><FinderServiceGate><Suspense fallback={<div role="status" className="min-h-[100dvh] p-6 text-sm text-[#475467]">화면을 불러오는 중…</div>}><Switch>
    <Route path="/scan/:qrToken/chat" component={ScanContactPage} />
    <Route path="/scan/:qrToken/contact" component={ScanContactPage} />
    <Route path="/scan/:qrToken" component={ScanPage} />
    <Route path="/scan" component={ScanPage} />
    <Route path="/organization-scan/:token" component={OrganizationScanPage} />
    <Route path="/terms"><LegalDocumentPage documentType="terms" /></Route>
    <Route path="/privacy"><LegalDocumentPage documentType="privacy" /></Route>
    <Route path="/support/chat" component={SupportChatPage} />
    <Route path="/support" component={SupportPage} />
  </Switch></Suspense></FinderServiceGate></LanguageProvider></ThemeProvider></QueryClientProvider>
}
