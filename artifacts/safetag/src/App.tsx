import { Component, lazy, Suspense, useEffect, useState, type ComponentType, type ErrorInfo, type ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from '@/components/ui/toaster';
import { TooltipProvider } from '@/components/ui/tooltip';
import { Route, Switch, Redirect, useLocation } from 'wouter';
import { ThemeProvider } from 'next-themes';
const NotFound = lazy(() => import('@/pages/not-found')); import LandingPage from '@/pages/landing'; import LoginPage from '@/pages/login'; const SignupPage = lazy(() => import('@/pages/signup')); const EmailSignupPage = lazy(() => import('@/pages/email-signup')); const VerifyEmailPage = lazy(() => import('@/pages/verify-email')); const ForgotPasswordPage = lazy(() => import('@/pages/forgot-password')); const UpdatePasswordPage = lazy(() => import('@/pages/update-password')); const PasswordVerifyPage = lazy(() => import('@/pages/password-verify')); const PasswordSettingsPage = lazy(() => import('@/pages/password-settings')); const SupportPage = lazy(() => import('@/pages/support')); const SupportChatPage = lazy(() => import('@/pages/support-chat')); const AdminSupportPage = lazy(() => import('@/pages/admin-support')); const DashboardHomePage = lazy(() => import('@/pages/dashboard-home')); const OrganizationPortalPage = lazy(() => import('@/pages/organization-portal')); const OrganizationWorkspacePage = lazy(() => import('@/pages/organization-workspace')); const OrganizationScanPage = lazy(() => import('@/pages/organization-scan')); const OrganizationInvitePage = lazy(() => import('@/pages/organization-invite')); const DashboardMapPage = lazy(() => import('@/pages/dashboard-map')); const DashboardItemsPage = lazy(() => import('@/pages/dashboard-items')); const DashboardActivityPage = lazy(() => import('@/pages/dashboard-activity')); const DashboardRegisterPage = lazy(() => import('@/pages/dashboard-register')); const DashboardClaimQrPage = lazy(() => import('@/pages/dashboard-claim-qr')); const DashboardItemQrPage = lazy(() => import('@/pages/dashboard-item-qr')); const DashboardItemScansPage = lazy(() => import('@/pages/dashboard-item-scans')); const DashboardEditScanPage = lazy(() => import('@/pages/dashboard-edit-scan')); const DashboardSettingsPage = lazy(() => import('@/pages/dashboard-settings')); const DashboardProfileEditPage = lazy(() => import('@/pages/dashboard-profile-edit')); const DashboardTransfersPage = lazy(() => import('@/pages/dashboard-transfers')); const QrOrderPage = lazy(() => import('@/pages/qr-order')); const ScanPage = lazy(() => import('@/pages/scan')); const ScanContactPage = lazy(() => import('@/pages/scan-contact')); const DashboardMessagesPage = lazy(() => import('@/pages/dashboard-messages')); const AdminLoginPage = lazy(() => import('@/pages/admin-login')); const AdminDashboardPage = lazy(() => import('@/pages/admin-dashboard')); const AdminOrganizationsPage = lazy(() => import('@/pages/admin-organizations')); const AdminUsersPage = lazy(() => import('@/pages/admin-users')); const AdminItemsPage = lazy(() => import('@/pages/admin-items')); const AdminQrStickersPage = lazy(() => import('@/pages/admin-qr-stickers')); const AdminQrStickerDetailPage = lazy(() => import('@/pages/admin-qr-sticker-detail')); const AdminOrdersPage = lazy(() => import('@/pages/admin-orders')); const AdminScansPage = lazy(() => import('@/pages/admin-scans')); const AdminMessagesPage = lazy(() => import('@/pages/admin-messages')); const AdminSettingsPage = lazy(() => import('@/pages/admin-settings')); const AdminAdminsPage = lazy(() => import('@/pages/admin-admins')); const AdminMaintenancePage = lazy(() => import('@/pages/admin-maintenance')); const AdminReportsPage = lazy(() => import('@/pages/admin-reports')); const AdminAuditLogsPage = lazy(() => import('@/pages/admin-audit-logs')); const AdminNotificationsPage = lazy(() => import('@/pages/admin-notifications')); const MaintenancePage = lazy(() => import('@/pages/maintenance')); const LegalDocumentPage = lazy(async () => ({ default: (await import('@/pages/legal-document')).LegalDocumentPage })); const AuthCallbackPage = lazy(() => import('@/pages/auth-callback')); const DashboardLayout = lazy(() => import('@/components/layout/dashboard-layout')); import { AuthProvider, useAuth } from '@/hooks/use-auth'; import { AdminAuthProvider, useAdminAuth } from '@/hooks/use-admin-auth'; import { AdminPermissionProvider, useAdminPermissions, type AdminPermission } from '@/hooks/use-admin-permissions'; import { LanguageProvider } from '@/lib/language'; import MaintenanceGate from '@/components/maintenance-gate-resilient'; import ServiceFeatureGate from '@/components/service-feature-gate'; import LanguageDomBridge from '@/components/language-dom-bridge'; import LanguageCompleteBridge from '@/components/language-complete-bridge';
import { ErrorDiagnosticView } from '@/components/error-diagnostic-view';
import { getPendingAuthRedirect } from '@/lib/auth-redirect';
const LoadingPreviewPage = lazy(() => import('@/pages/loading-preview'));
const queryClient = new QueryClient({ defaultOptions: { queries: { retry: 2, retryDelay: (attempt) => Math.min(1000 * 2 ** attempt, 8000), refetchOnReconnect: true } } });
function FullScreenLoader() { return <div role="status" aria-label="SafeTag를 준비하는 중" style={{minHeight:"100dvh",width:"100%",padding:24,boxSizing:"border-box",display:"flex",flexDirection:"column",justifyContent:"center",gap:14,background:"var(--background, #F4F5F7)"}}><style>{`@keyframes safetagAppShimmer{0%{background-position:100% 0}100%{background-position:-100% 0}}@media(prefers-reduced-motion:reduce){.safetag-app-shimmer{animation:none!important}}`}</style><div className="safetag-app-shimmer" style={{width:76,height:76,margin:"0 auto 12px",borderRadius:20,background:"linear-gradient(90deg,#EAECEF 25%,#F5F6F8 50%,#EAECEF 75%)",backgroundSize:"200% 100%",animation:"safetagAppShimmer 1.35s ease-in-out infinite"}}/><div className="safetag-app-shimmer" style={{height:112,borderRadius:20,background:"linear-gradient(90deg,#EAECEF 25%,#F5F6F8 50%,#EAECEF 75%)",backgroundSize:"200% 100%",animation:"safetagAppShimmer 1.35s ease-in-out infinite"}}/><div className="safetag-app-shimmer" style={{height:88,borderRadius:20,background:"linear-gradient(90deg,#EAECEF 25%,#F5F6F8 50%,#EAECEF 75%)",backgroundSize:"200% 100%",animation:"safetagAppShimmer 1.35s ease-in-out infinite"}}/></div>; }
class AppErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state: { error: Error | null } = { error: null }
  static getDerivedStateFromError(error: Error) { return { error } }
  componentDidCatch(error: Error, info: ErrorInfo) { console.error("SafeTag runtime error", error, info) }
  handleReload = () => { window.location.reload() }
  render() {
    if (!this.state.error) return this.props.children
    return <div className="min-h-screen w-full flex items-center justify-center bg-background px-6"><ErrorDiagnosticView error={this.state.error} onRetry={this.handleReload} /></div>
  }
}
class DashboardPageErrorBoundary extends Component<{ page: string; children: ReactNode }, { error: Error | null }> {
  state: { error: Error | null } = { error: null }
  static getDerivedStateFromError(error: Error) { return { error } }
  componentDidCatch(error: Error, info: ErrorInfo) { console.error("SafeTag dashboard page error", this.props.page, error, info) }
  render() {
    if (!this.state.error) return this.props.children
    return <div className="min-h-screen w-full flex items-center justify-center bg-[#F2F4F6] px-6"><ErrorDiagnosticView error={this.state.error} page={this.props.page} onRetry={() => window.location.reload()} /></div>
  }
}
function isUnconfirmedEmailUser(user: { identities?: Array<{ provider?: string | null }> | null; email_confirmed_at?: string | null }) { return (user.identities ?? []).some((identity) => identity.provider === 'email') && !user.email_confirmed_at; }
function ProtectedRoute({ page }: { page?: "home" | "map" | "messages" | "items" | "register" | "claim" | "settings" | "profile" | "activity" | "itemQr" | "itemScans" | "editScan" | "transfers" | "organization" | "organizationWorkspace" }) {
  const [currentPath] = useLocation()
  const { user, session, loading, onboardingCompleted, refreshSession, signOut } = useAuth()
  const [checkingSession, setCheckingSession] = useState(false)
  const [sessionCheckComplete, setSessionCheckComplete] = useState(false)
  const [recoveryError, setRecoveryError] = useState<string | null>(null)
  const [authLoadTimedOut, setAuthLoadTimedOut] = useState(false)

  useEffect(() => {
    if (!loading) {
      setAuthLoadTimedOut(false)
      return
    }
    const timeout = window.setTimeout(() => setAuthLoadTimedOut(true), 15000)
    return () => window.clearTimeout(timeout)
  }, [loading])

  useEffect(() => {
    let mounted = true
    if (loading || user || sessionCheckComplete) return
    setCheckingSession(true)
    const recoverSession = async () => {
      try {
        await refreshSession()
      } catch (error) {
        console.error("Dashboard session recovery failed", error)
      } finally {
        if (mounted) {
          setCheckingSession(false)
          setSessionCheckComplete(true)
        }
      }
    }
    void recoverSession()
    return () => { mounted = false }
  }, [loading, user, sessionCheckComplete])

  if (loading && authLoadTimedOut) {
    return <div role="alert" className="min-h-screen w-full flex items-center justify-center bg-[#F2F4F6] px-6"><div className="w-full max-w-md rounded-3xl bg-white p-7 text-center shadow-sm"><h1 className="text-lg font-bold text-[#191F28]">로그인 정보를 확인하지 못했습니다.</h1><p className="mt-2 text-sm leading-6 text-[#6B7684]">인증 서버 응답이 지연되고 있습니다. 네트워크를 확인한 뒤 다시 시도하거나 다시 로그인해 주세요.</p><button type="button" onClick={() => { setAuthLoadTimedOut(false); setCheckingSession(true); void refreshSession().catch((error) => setRecoveryError(error instanceof Error ? error.message : "세션 확인 실패")).finally(() => setCheckingSession(false)); }} className="mt-5 h-12 w-full rounded-xl bg-[#3182F6] px-4 text-sm font-semibold text-white">다시 시도</button>{recoveryError && <p className="mt-3 text-sm text-red-700">{recoveryError}</p>}<button type="button" onClick={() => void signOut()} className="mt-2 h-11 w-full rounded-xl text-sm font-semibold text-[#6B7684]">로그아웃</button></div></div>
  }
  if (loading || checkingSession) return <FullScreenLoader />

  // A signed-in user with an unknown onboarding state must never be trapped
  // behind an infinite logo-only loader. Give them an actionable recovery path.
  if (session && onboardingCompleted === null) {
    const retryProfile = async () => {
      setCheckingSession(true)
      setRecoveryError(null)
      try {
        const recovered = await refreshSession()
        if (!recovered) setRecoveryError("로그인 세션을 확인하지 못했습니다. 다시 로그인해 주세요.")
      } catch (error) {
        setRecoveryError(error instanceof Error ? error.message : "회원 정보를 불러오지 못했습니다.")
      } finally {
        setCheckingSession(false)
      }
    }
    return (
      <div role="alert" className="min-h-screen w-full flex items-center justify-center bg-[#F2F4F6] px-6">
        <div className="w-full max-w-md rounded-3xl bg-white p-7 text-center shadow-sm">
          <img src="/safetag-logo.png" alt="SafeTag" className="mx-auto mb-5 h-12 w-12 object-contain"  loading="lazy" onError={(event) => { event.currentTarget.style.visibility = "hidden"; }}/>
          <h1 className="text-lg font-bold text-[#191F28]">회원 정보를 불러오지 못했습니다.</h1>
          <p className="mt-2 text-sm leading-6 text-[#6B7684]">로그인은 확인됐지만 계정 설정을 불러오는 중 문제가 발생했습니다. 네트워크를 확인한 뒤 다시 시도해 주세요.</p>
          {recoveryError && <p className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{recoveryError}</p>}
          <button type="button" onClick={() => void retryProfile()} disabled={checkingSession} className="mt-5 h-12 w-full rounded-xl bg-[#3182F6] px-4 text-sm font-semibold text-white disabled:opacity-50">다시 시도</button>
          <button type="button" onClick={() => void signOut()} className="mt-2 h-11 w-full rounded-xl px-4 text-sm font-semibold text-[#6B7684]">로그아웃</button>
        </div>
      </div>
    )
  }

  if (!user) {
    const returnPath = `${window.location.pathname}${window.location.search}${window.location.hash}`
    return <Redirect to={`/login?redirect=${encodeURIComponent(returnPath)}`} />
  }
  if (isUnconfirmedEmailUser(user)) return <Redirect to={`/verify-email?email=${encodeURIComponent(user.email ?? '')}`} />
  if (!onboardingCompleted) return <Redirect to="/signup" />
  if (page === "organization") return <DashboardPageErrorBoundary page="/organizations"><OrganizationPortalPage /></DashboardPageErrorBoundary>
  if (page === "organizationWorkspace") return <DashboardPageErrorBoundary page="/organizations/workspace"><OrganizationWorkspacePage /></DashboardPageErrorBoundary>
  if (page === "home") return <DashboardPageErrorBoundary page="/dashboard"><DashboardLayout><DashboardHomePage /></DashboardLayout></DashboardPageErrorBoundary>
  if (page === "map") return <DashboardPageErrorBoundary page="/map"><DashboardLayout><DashboardMapPage /></DashboardLayout></DashboardPageErrorBoundary>
  if (page === "messages") return <DashboardPageErrorBoundary page="/messages"><DashboardLayout><DashboardMessagesPage /></DashboardLayout></DashboardPageErrorBoundary>
  if (page) {
    const pageComponent = page === "items" ? <DashboardItemsPage /> : page === "register" ? <DashboardRegisterPage /> : page === "claim" ? <DashboardClaimQrPage /> : page === "profile" ? <DashboardProfileEditPage /> : page === "settings" ? <DashboardSettingsPage /> : page === "activity" ? <DashboardActivityPage /> : page === "itemQr" ? <DashboardItemQrPage /> : page === "itemScans" ? <DashboardItemScansPage /> : page === "editScan" ? <DashboardEditScanPage /> : <DashboardTransfersPage />
    return <DashboardPageErrorBoundary key={currentPath} page={currentPath}><DashboardLayout>{pageComponent}</DashboardLayout></DashboardPageErrorBoundary>
  }
  return <DashboardPageErrorBoundary key={currentPath} page={currentPath}><DashboardLayout><Switch>
    <Route path="/dashboard/items/:id/qr" component={DashboardItemQrPage} />
    <Route path="/dashboard/items/:id/scans/:scanId/edit" component={DashboardEditScanPage} />
    <Route path="/dashboard/items/:id/scans" component={DashboardItemScansPage} />
    <Route path="/dashboard/activity" component={DashboardActivityPage} />
    <Route path="/dashboard/items" component={() => <DashboardPageErrorBoundary page="/dashboard/items"><DashboardItemsPage /></DashboardPageErrorBoundary>} />
    <Route path="/dashboard/register" component={() => <DashboardPageErrorBoundary page="/dashboard/register"><DashboardRegisterPage /></DashboardPageErrorBoundary>} />
    <Route path="/dashboard/transfers" component={DashboardTransfersPage} />
    <Route path="/dashboard/settings" component={() => <DashboardPageErrorBoundary page="/dashboard/settings"><DashboardSettingsPage /></DashboardPageErrorBoundary>} />
    <Route component={NotFound} />
  </Switch></DashboardLayout></DashboardPageErrorBoundary>
}
function SignupRoute() { const { user, loading, onboardingCompleted } = useAuth(); if (loading) return <FullScreenLoader />; if (!user) return <Redirect to="/login" />; if (isUnconfirmedEmailUser(user)) return <Redirect to={`/verify-email?email=${encodeURIComponent(user.email ?? '')}`} />; if (onboardingCompleted) return <Redirect to={getPendingAuthRedirect()} />; return <SignupPage />; }
function PasswordVerifyRoute() { const { user, loading } = useAuth(); if (loading) return <FullScreenLoader />; if (!user) return <Redirect to="/login" />; return <PasswordVerifyPage />; }
function PasswordSettingsRoute() { const { user, loading } = useAuth(); if (loading) return <FullScreenLoader />; if (!user) return <Redirect to="/login" />; return <Redirect to="/dashboard/settings" />; }
function AdminLoginRoute() { return <AdminAuthProvider><AdminLoginPage /></AdminAuthProvider>; }
class AdminConsoleErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state: { error: Error | null } = { error: null }
  static getDerivedStateFromError(error: Error) { return { error } }
  componentDidCatch(error: Error, info: ErrorInfo) { console.error("SafeTag admin console error", error, info) }
  render() {
    if (!this.state.error) return this.props.children
    return <div style={{ minHeight: "70vh", display: "flex", alignItems: "center", justifyContent: "center", padding: 24, background: "#F2F4F6" }}><ErrorDiagnosticView error={this.state.error} page={window.location.pathname} onRetry={() => window.location.reload()} /></div>
  }
}
function AdminProtectedRoute({ component: Component, permission }: { component: ComponentType; permission: AdminPermission }) { const { user, loading, isAdmin } = useAdminAuth(); const { loading: permissionLoading, hasPermission } = useAdminPermissions(); if (loading || permissionLoading) return <FullScreenLoader />; if (!user) return <Redirect to="/admin/login" />; if (!isAdmin) return <Redirect to="/admin/login?error=not_admin" />; if (!hasPermission(permission)) return <AdminAccessDenied />; return <AdminConsoleErrorBoundary><Component /></AdminConsoleErrorBoundary>; }
function AdminAccessDenied() { const { signOut } = useAdminAuth(); return <div className="min-h-screen flex items-center justify-center bg-muted/30 px-6"><div className="w-full max-w-md rounded-2xl border border-border bg-card p-6 text-center shadow-sm"><h1 className="text-xl font-bold">접근 권한이 없습니다.</h1><p className="mt-2 text-sm text-muted-foreground">현재 관리자 계정에는 이 페이지를 사용할 권한이 없습니다. SafeTag 루트 관리자가 권한을 변경할 수 있습니다.</p><button type="button" onClick={() => void signOut()} className="mt-5 inline-flex h-10 items-center justify-center rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground">로그아웃</button></div></div> }
function AdminRoute({ component: Component, permission }: { component: ComponentType; permission: AdminPermission }) { return <AdminAuthProvider><AdminPermissionProvider><AdminProtectedRoute component={Component} permission={permission} /></AdminPermissionProvider></AdminAuthProvider>; }
function RouteLoadingFallback() {
  return <div role="status" aria-label="페이지를 불러오는 중" style={{minHeight:"50vh",padding:20,display:"flex",flexDirection:"column",justifyContent:"center",gap:12,background:"#F2F4F6",boxSizing:"border-box"}}><style>{`@keyframes safetagRouteShimmer{0%{background-position:100% 0}100%{background-position:-100% 0}}@media(prefers-reduced-motion:reduce){.safetag-route-shimmer{animation:none!important}}`}</style><div className="safetag-route-shimmer" style={{height:56,borderRadius:20,background:"linear-gradient(90deg,#EAECEF 25%,#F5F6F8 50%,#EAECEF 75%)",backgroundSize:"200% 100%",animation:"safetagRouteShimmer 1.35s ease-in-out infinite"}}/><div className="safetag-route-shimmer" style={{height:148,borderRadius:20,background:"linear-gradient(90deg,#EAECEF 25%,#F5F6F8 50%,#EAECEF 75%)",backgroundSize:"200% 100%",animation:"safetagRouteShimmer 1.35s ease-in-out infinite"}}/><div className="safetag-route-shimmer" style={{height:108,borderRadius:20,background:"linear-gradient(90deg,#EAECEF 25%,#F5F6F8 50%,#EAECEF 75%)",backgroundSize:"200% 100%",animation:"safetagRouteShimmer 1.35s ease-in-out infinite"}}/></div>
}
function Router() { return <Suspense fallback={<RouteLoadingFallback />}><Switch><Route path="/" component={LandingPage} /><Route path="/landing" component={LandingPage} /><Route path="/loading-preview" component={LoadingPreviewPage} /><Route path="/maintenance" component={MaintenancePage} /><Route path="/login" component={LoginPage} /><Route path="/auth/callback" component={AuthCallbackPage} /><Route path="/email-signup" component={EmailSignupPage} /><Route path="/verify-email" component={VerifyEmailPage} /><Route path="/forgot-password" component={ForgotPasswordPage} /><Route path="/update-password" component={UpdatePasswordPage} /><Route path="/signup" component={SignupRoute} /><Route path="/password-verify" component={PasswordVerifyRoute} /><Route path="/password-settings" component={PasswordSettingsRoute} /><Route path="/help"><Redirect to="/support" /></Route><Route path="/contact"><Redirect to="/support" /></Route><Route path="/support/chat" component={SupportChatPage} /><Route path="/support" component={SupportPage} /><Route path="/terms"><LegalDocumentPage documentType="terms" /></Route><Route path="/privacy"><LegalDocumentPage documentType="privacy" /></Route><Route path="/scan/:qrToken/chat" component={ScanContactPage} /><Route path="/scan/:qrToken/contact" component={ScanContactPage} /><Route path="/scan" component={ScanPage} /><Route path="/scan/:qrToken" component={ScanPage} /><Route path="/admin/login" component={AdminLoginRoute} /><Route path="/admin/organizations"><AdminRoute component={AdminOrganizationsPage} permission="organizations.view" /></Route><Route path="/admin/notifications"><AdminRoute component={AdminNotificationsPage} permission="settings.view" /></Route><Route path="/admin/maintenance"><AdminRoute component={AdminMaintenancePage} permission="maintenance.view" /></Route><Route path="/admin/orders"><AdminRoute component={AdminOrdersPage} permission="orders.view" /></Route><Route path="/admin/reports"><AdminRoute component={AdminReportsPage} permission="reports.view" /></Route><Route path="/admin/audit-logs"><AdminRoute component={AdminAuditLogsPage} permission="audit.view" /></Route><Route path="/admin/users/:id"><AdminRoute component={AdminUsersPage} permission="users.view" /></Route><Route path="/admin/users"><AdminRoute component={AdminUsersPage} permission="users.view" /></Route><Route path="/admin/items/:id"><AdminRoute component={AdminItemsPage} permission="items.view" /></Route><Route path="/admin/items"><AdminRoute component={AdminItemsPage} permission="items.view" /></Route><Route path="/admin/qr-stickers/:id"><AdminRoute component={AdminQrStickerDetailPage} permission="qr.view" /></Route><Route path="/admin/qr-stickers"><AdminRoute component={AdminQrStickersPage} permission="qr.view" /></Route><Route path="/admin/scans/:id"><AdminRoute component={AdminScansPage} permission="scans.view" /></Route><Route path="/admin/scans"><AdminRoute component={AdminScansPage} permission="scans.view" /></Route><Route path="/admin/messages/:id"><AdminRoute component={AdminMessagesPage} permission="messages.view" /></Route><Route path="/admin/support"><AdminRoute component={AdminSupportPage} permission="messages.manage" /></Route><Route path="/admin/messages"><AdminRoute component={AdminMessagesPage} permission="messages.view" /></Route><Route path="/admin/settings"><AdminRoute component={AdminSettingsPage} permission="settings.view" /></Route><Route path="/admin/admins"><AdminRoute component={AdminAdminsPage} permission="admins.view" /></Route><Route path="/admin"><AdminRoute component={AdminDashboardPage} permission="dashboard.view" /></Route><Route path="/qr-order" component={QrOrderPage} />
<Route path="/organization-scan/:token" component={OrganizationScanPage} /><Route path="/organizations/invite/:token" component={OrganizationInvitePage} /><Route path="/organizations/invite" component={OrganizationInvitePage} /><Route path="/organizations/:organizationId/:section" component={() => <ProtectedRoute page="organizationWorkspace" />} /><Route path="/organizations/:organizationId" component={() => <ProtectedRoute page="organizationWorkspace" />} /><Route path="/organizations" component={() => <ProtectedRoute page="organization" />} /><Route path="/dashboard" component={() => <ProtectedRoute page="home" />} /><Route path="/home" component={() => <ProtectedRoute page="home" />} /><Route path="/map" component={() => <ProtectedRoute page="map" />} />
<Route path="/items/:id/qr" component={() => <ProtectedRoute page="itemQr" />} /><Route path="/items/:id/scans/:scanId/edit" component={() => <ProtectedRoute page="editScan" />} /><Route path="/items/:id/scans" component={() => <ProtectedRoute page="itemScans" />} />
<Route path="/items/claim" component={() => <ProtectedRoute page="claim" />} /><Route path="/items" component={() => <ProtectedRoute page="items" />} /><Route path="/register" component={() => <ProtectedRoute page="register" />} /><Route path="/messages" component={() => <ProtectedRoute page="messages" />} /><Route path="/settings/profile" component={() => <ProtectedRoute page="profile" />} /><Route path="/settings" component={() => <ProtectedRoute page="settings" />} /><Route path="/activity" component={() => <ProtectedRoute page="activity" />} /><Route path="/transfers" component={() => <ProtectedRoute page="transfers" />} />
<Route path="/dashboard/items/:id/qr" component={() => <LegacyDashboardRedirect to="items" />} /><Route path="/dashboard/items/:id/scans/:scanId/edit" component={() => <LegacyDashboardRedirect to="items" />} /><Route path="/dashboard/items/:id/scans" component={() => <LegacyDashboardRedirect to="items" />} />
<Route path="/dashboard/items" component={() => <LegacyDashboardRedirect to="items" />} /><Route path="/dashboard/register" component={() => <LegacyDashboardRedirect to="register" />} /><Route path="/dashboard/messages" component={() => <LegacyDashboardRedirect to="messages" />} /><Route path="/dashboard/settings" component={() => <LegacyDashboardRedirect to="settings" />} /><Route path="/dashboard/activity" component={() => <LegacyDashboardRedirect to="activity" />} />
<Route path="/dashboard/claim-qr" component={() => <ProtectedRoute page="claim" />} /><Route path="/dashboard/:rest*"><ProtectedRoute /></Route><Route component={NotFound} /></Switch></Suspense>; }
function LegacyDashboardRedirect({ to }: { to: string }) { const [location] = useLocation(); const suffix = typeof window !== "undefined" ? window.location.search + window.location.hash : ""; const parts = location.split("/").filter(Boolean); const target = to === "items" && parts.length >= 4 ? "/items/" + parts[2] + (parts[3] === "scans" ? "/scans" + (parts[4] ? "/" + parts[4] : "") + (parts[5] === "edit" ? "/edit" : "") : parts[3] === "qr" ? "/qr" : "") : "/" + to; return <Redirect to={target + suffix} />; }
function ScrollToTop() {
  const [location] = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
    const path = location.split("?")[0];
    if (path.startsWith("/admin") || (path.startsWith("/organizations/") && !path.startsWith("/organizations/invite"))) return;
    const titles: Array<[string, string]> = [
      ["/login", "로그인 | SafeTag"],
      ["/signup", "회원가입 | SafeTag"],
      ["/email-signup", "이메일 회원가입 | SafeTag"],
      ["/verify-email", "이메일 인증 | SafeTag"],
      ["/forgot-password", "비밀번호 찾기 | SafeTag"],
      ["/update-password", "비밀번호 재설정 | SafeTag"],
      ["/support/chat", "고객센터 대화 | SafeTag"],
      ["/support", "고객센터 | SafeTag"],
      ["/organizations/invite", "워크스페이스 초대 | SafeTag"],
      ["/organization-scan", "현장 습득물 접수 | SafeTag"],
      ["/scan", "QR 스캔 | SafeTag"],
      ["/items/claim", "실물 QR 등록 | SafeTag"],
      ["/dashboard/claim-qr", "실물 QR 등록 | SafeTag"],
      ["/dashboard/messages", "메시지 | SafeTag"],
      ["/dashboard/settings", "설정 | SafeTag"],
      ["/terms", "이용약관 | SafeTag"],
      ["/privacy", "개인정보처리방침 | SafeTag"],
      ["/items", "내 물건 | SafeTag"],
      ["/messages", "메시지 | SafeTag"],
      ["/settings", "설정 | SafeTag"],
      ["/map", "지도 | SafeTag"],
      ["/dashboard", "내 물건 | SafeTag"],
      ["/home", "내 물건 | SafeTag"],
      ["/", "SafeTag | 분실물 QR 태그 서비스"],
    ];
    const match = titles.find(([prefix]) => path === prefix || (prefix !== "/" && path.startsWith(prefix + "/")));
    document.title = match?.[1] ?? "SafeTag";
  }, [location]);
  return null;
}
function NetworkStatusBanner() {
  const [online, setOnline] = useState(() => typeof navigator === "undefined" ? true : navigator.onLine);
  const [retrying, setRetrying] = useState(false);
  useEffect(() => {
    const onOnline = () => {
      setOnline(true);
      setRetrying(false);
    };
    const onOffline = () => {
      setOnline(false);
      setRetrying(false);
    };
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => { window.removeEventListener("online", onOnline); window.removeEventListener("offline", onOffline); };
  }, []);
  if (online) return null;
  const retry = async () => {
    if (retrying) return;
    setRetrying(true);
    try {
      await queryClient.refetchQueries({ type: "active" });
    } finally {
      setRetrying(false);
    }
    setOnline(typeof navigator === "undefined" ? true : navigator.onLine);
  };
  return (
    <div role="status" aria-live="polite" style={{ position: "fixed", top: "env(safe-area-inset-top, 0px)", left: 0, right: 0, zIndex: 9999, display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "center", gap: 10, padding: "10px 16px", backgroundColor: "#FFF0F1", color: "#8F1D2C", textAlign: "center", fontSize: "13px", fontWeight: 600, boxShadow: "0 2px 12px rgba(25,31,40,.12)" }}>
      <span>인터넷 연결이 끊어졌어요. 연결 상태를 확인해 주세요.</span>
      <button type="button" onClick={() => void retry()} disabled={retrying} style={{ minWidth: 44, minHeight: 44, padding: "0 14px", border: "1px solid #B42332", borderRadius: 10, background: "#FFFFFF", color: "#8F1D2C", fontWeight: 700, cursor: retrying ? "wait" : "pointer", opacity: retrying ? .7 : 1 }}>
        {retrying ? "확인 중..." : "다시 시도"}
      </button>
    </div>
  );
}
function RuntimeRecovery() {
  useEffect(() => {
    const key = "safetag_chunk_reload_attempted";
    const isChunkError = (value: unknown) => {
      const message = value instanceof Error ? value.message : String(value ?? "");
      return /ChunkLoadError|Failed to fetch dynamically imported module|Importing a module script failed|Loading chunk [\\d]+ failed/i.test(message);
    };
    const recover = (value: unknown) => {
      if (!isChunkError(value)) return;
      try {
        if (sessionStorage.getItem(key) === "1") return;
        sessionStorage.setItem(key, "1");
      } catch { return; }
      window.location.reload();
    };
    const onError = (event: ErrorEvent) => recover(event.error || event.message);
    const onRejection = (event: PromiseRejectionEvent) => recover(event.reason);
    const clearAfterLoad = () => { try { sessionStorage.removeItem(key); } catch { /* storage may be blocked */ } };
    window.addEventListener("error", onError);
    window.addEventListener("unhandledrejection", onRejection);
    window.addEventListener("load", clearAfterLoad, { once: true });
    return () => {
      window.removeEventListener("error", onError);
      window.removeEventListener("unhandledrejection", onRejection);
      window.removeEventListener("load", clearAfterLoad);
    };
  }, []);
  return null;
}
function ThemeColorSync() {
  const [location] = useLocation();
  useEffect(() => {
    const update = () => {
      let meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
      if (!meta) { meta = document.createElement("meta"); meta.name = "theme-color"; document.head.appendChild(meta); }
      meta.content = document.documentElement.classList.contains("dark") ? "#101013" : "#F4F5F7";
    };
    update();
    const observer = new MutationObserver(update);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    return () => observer.disconnect();
  }, [location]);
  return null;
}
function App() { return <AppErrorBoundary><QueryClientProvider client={queryClient}><ThemeProvider attribute="class" defaultTheme="light" enableSystem><AuthProvider><LanguageProvider><ScrollToTop /><RuntimeRecovery /><NetworkStatusBanner /><ThemeColorSync /><style>{`
html.dark body { background: #101013 !important; color: #F4F4F6 !important; }
html.dark [style*="background-color:#F2F4F6"], html.dark [style*="background-color: #F2F4F6"], html.dark [style*="background-color: rgb(242, 244, 246)"] { background-color: #101013 !important; }
html.dark [style*="rgba(242,244,246"] { background-color: #17171C !important; }
html.dark [style*="background-color:#FFFFFF"], html.dark [style*="background-color: #FFFFFF"], html.dark [style*="background-color: rgb(255, 255, 255)"] { background-color: #1C1C22 !important; }
html.dark [style*="#191F28"], html.dark [style*="color: rgb(25, 31, 40)"] { color: #F4F4F6 !important; }
html.dark [style*="#6B7684"], html.dark [style*="#8B95A1"], html.dark [style*="#596575"], html.dark [style*="#4E5968"], html.dark [style*="#333D4B"], html.dark [style*="color: rgb(107, 118, 132)"], html.dark [style*="color: rgb(139, 149, 161)"], html.dark [style*="color: rgb(89, 101, 117)"], html.dark [style*="color: rgb(78, 89, 104)"], html.dark [style*="color: rgb(51, 61, 75)"] { color: #9E9EA8 !important; }
html.dark [style*="#E5E8EB"], html.dark [style*="#F2F4F6"], html.dark [style*="rgb(229, 232, 235)"], html.dark [style*="rgb(242, 244, 246)"] { border-color: #2C2C35 !important; }
html.dark [style*="#F8FAFC"], html.dark [style*="rgb(248, 250, 252)"] { background-color: #17171C !important; }
html.dark input, html.dark textarea { color: #F4F4F6 !important; }
@keyframes safetagPageEnter { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: translateY(0); } }
#root main { animation: safetagPageEnter 180ms cubic-bezier(0.22, 1, 0.36, 1) both; }
@media (prefers-reduced-motion: reduce) { #root main { animation: none !important; } #root [aria-label*="불러오는 중"] *, #root [aria-label*="준비하는 중"] * { animation: none !important; } }
html, body, #root { max-width: 100%; overflow-x: hidden; }
body, button, input, textarea, select { word-break: keep-all; overflow-wrap: anywhere; }
#root :where(h1, h2, h3, h4, p, li, label, button, [role="status"], [role="alert"]) { word-break: keep-all; }
button, [role="button"], a[role="button"], input, select, textarea { min-height: 44px; }
.text-success { color: hsl(142 65% 30%) !important; }
.text-warning { color: hsl(38 92% 32%) !important; }
.text-destructive { color: hsl(0 84% 44%) !important; }
.bg-destructive { background-color: hsl(0 84% 44%) !important; }
.dark .text-success { color: hsl(142 65% 60%) !important; }
.dark .text-warning { color: hsl(38 88% 65%) !important; }
.dark .text-destructive { color: hsl(0 65% 65%) !important; }
.dark .bg-destructive { background-color: hsl(0 65% 40%) !important; }
`}</style><LanguageDomBridge /><TooltipProvider><MaintenanceGate><ServiceFeatureGate><Router /></ServiceFeatureGate></MaintenanceGate><Toaster /></TooltipProvider></LanguageProvider></AuthProvider></ThemeProvider></QueryClientProvider></AppErrorBoundary>; }
export default App;
