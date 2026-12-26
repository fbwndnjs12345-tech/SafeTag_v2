import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { ThemeProvider } from "next-themes"
import { Route, Switch, useLocation } from "wouter"
import { Suspense, lazy, useEffect, useState } from "react"
import { LanguageProvider } from "@/lib/language"
import { supabase } from "@/lib/supabase"
import { getFinderGateDecision, FinderFeatureGateContext, type FinderFeatureState } from "@/lib/finder-feature-gate"

const ScanPage = lazy(() => import("@/pages/scan"))
const ScanContactPage = lazy(() => import("@/pages/scan-contact"))
const OrganizationScanPage = lazy(() => import("@/pages/organization-scan"))
const LegalDocumentPage = lazy(async () => ({ default: (await import("@/pages/legal-document")).LegalDocumentPage }))
const queryClient = new QueryClient({ defaultOptions: { queries: { retry: 1, refetchOnReconnect: true } } })
const ALLOW_FINDER_REPORTS_DURING_MAINTENANCE = import.meta.env.VITE_FINDER_ALLOW_REPORT_DURING_MAINTENANCE === "true"

function FinderServiceGate({ children }: { children: React.ReactNode }) {
  const [location] = useLocation()
  const [decision, setDecision] = useState({ blocked: null as string | null, readOnly: false, message: "" })
  const [checking, setChecking] = useState(true)
  useEffect(() => {
    let active = true
    const pathname = location.split("?")[0]
    const route = /\/organization-scan\//.test(pathname) ? "organization" : /\/scan\/[^/]+\/(chat|contact)\/?$/.test(pathname) ? "chat" : pathname.startsWith("/scan") ? "landing" : "legal"
    setChecking(true)
    void (async () => {
      try {
        const keys = route === "chat" ? ["qr_scan", "contact_report", "messages"] : route === "organization" ? ["qr_scan", "contact_report"] : route === "landing" ? ["qr_scan", "contact_report", "messages"] : []
        const [maintenanceResult, ...featureResults] = await Promise.all([
          supabase.rpc("get_maintenance_state"),
          ...keys.map(feature_key => supabase.rpc("get_service_feature", { p_feature_key: feature_key })),
        ])
        if (!active) return
        const maintenance = maintenanceResult.data as { enabled?: boolean; message?: string } | null
        const features = Object.fromEntries(keys.map((key, index) => [key, featureResults[index].data as FinderFeatureState | null]))
        setDecision(getFinderGateDecision({ route, features, maintenance: !!maintenance?.enabled, allowReportsDuringMaintenance: ALLOW_FINDER_REPORTS_DURING_MAINTENANCE, maintenanceMessage: maintenance?.message }))
      } catch (error) {
        console.warn("[SafeTag] Finder service gate check failed; using available page", error)
        if (active) setDecision({ blocked: null, readOnly: false, message: "" })
      } finally {
        if (active) setChecking(false)
      }
    })()
    return () => { active = false }
  }, [location])
  if (checking) return <main role="status" className="grid min-h-[100dvh] place-items-center p-6 text-sm text-[#475467]">서비스 상태를 확인하고 있습니다…</main>
  if (decision.blocked) return <main role="status" className="grid min-h-[100dvh] place-items-center p-6"><section className="max-w-sm text-center"><h1 className="text-lg font-bold">서비스 이용 안내</h1><p className="mt-3 whitespace-pre-line text-sm leading-6 text-[#475467]">{decision.blocked}</p><a href="/" className="mt-5 inline-flex min-h-11 items-center rounded-xl bg-[#1769E8] px-5 text-white">SafeTag 홈으로</a></section></main>
  return <FinderFeatureGateContext.Provider value={{ readOnly: decision.readOnly, message: decision.message }}>{children}</FinderFeatureGateContext.Provider>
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
  </Switch></Suspense></FinderServiceGate></LanguageProvider></ThemeProvider></QueryClientProvider>
}
