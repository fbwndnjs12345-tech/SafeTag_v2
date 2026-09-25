import { Component, useEffect, useState, type ComponentType, type ErrorInfo, type ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from '@/components/ui/toaster';
import { TooltipProvider } from '@/components/ui/tooltip';
import { Route, Switch, Redirect, useLocation } from 'wouter';
import { ThemeProvider } from 'next-themes';
import { Loader2 } from 'lucide-react';
import NotFound from '@/pages/not-found'; import LandingPage from '@/pages/landing'; import LoginPage from '@/pages/login'; import SignupPage from '@/pages/signup'; import EmailSignupPage from '@/pages/email-signup'; import VerifyEmailPage from '@/pages/verify-email'; import ForgotPasswordPage from '@/pages/forgot-password'; import UpdatePasswordPage from '@/pages/update-password'; import PasswordVerifyPage from '@/pages/password-verify'; import PasswordSettingsPage from '@/pages/password-settings'; import HelpPage from '@/pages/help'; import ContactPage from '@/pages/contact'; import DashboardHomePage from '@/pages/dashboard-home'; import DashboardItemsPage from '@/pages/dashboard-items'; import DashboardActivityPage from '@/pages/dashboard-activity'; import DashboardRegisterPage from '@/pages/dashboard-register'; import DashboardItemQrPage from '@/pages/dashboard-item-qr'; import DashboardItemScansPage from '@/pages/dashboard-item-scans'; import DashboardEditScanPage from '@/pages/dashboard-edit-scan'; import DashboardSettingsPage from '@/pages/dashboard-settings'; import DashboardTransfersPage from '@/pages/dashboard-transfers'; import ScanPage from '@/pages/scan'; import ScanContactPage from '@/pages/scan-contact'; import DashboardMessagesPage from '@/pages/dashboard-messages'; import AdminLoginPage from '@/pages/admin-login'; import AdminDashboardPage from '@/pages/admin-dashboard'; import AdminUsersPage from '@/pages/admin-users'; import AdminItemsPage from '@/pages/admin-items'; import AdminScansPage from '@/pages/admin-scans'; import AdminMessagesPage from '@/pages/admin-messages'; import AdminSettingsPage from '@/pages/admin-settings'; import AdminAdminsPage from '@/pages/admin-admins'; import AdminMaintenancePage from '@/pages/admin-maintenance'; import MaintenancePage from '@/pages/maintenance'; import { LegalDocumentPage } from '@/pages/legal-document'; import AuthCallbackPage from '@/pages/auth-callback'; import DashboardLayout from '@/components/layout/dashboard-layout'; import { AuthProvider, useAuth } from '@/hooks/use-auth'; import { AdminAuthProvider, useAdminAuth } from '@/hooks/use-admin-auth'; import { LanguageProvider } from '@/lib/language'; import MaintenanceGate from '@/components/maintenance-gate-resilient'; import ServiceFeatureGate from '@/components/service-feature-gate';
const queryClient = new QueryClient();
function FullScreenLoader() { return <div className="min-h-screen w-full flex items-center justify-center bg-background"><Loader2 className="h-8 w-8 animate-spin text-primary" /> </div>; }
class AppErrorBoundary extends Component<{ children: ReactNode }, { hasError: boolean }> {
  state = { hasError: false }

  static getDerivedStateFromError() {
    return { hasError: true }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("SafeTag runtime error", error, info)
  }

  handleReload = () => {
    window.location.reload()
  }

  render() {
    if (!this.state.hasError) return this.props.children
    return <div className="min-h-screen w-full flex items-center justify-center bg-background px-6">
      <div className="w-full max-w-md rounded-2xl border border-border bg-card p-6 text-center shadow-sm">
        <h1 className="text-xl font-bold">SafeTag를 불러오지 못했습니다.</h1>
        <p className="mt-2 text-sm text-muted-foreground">일시적인 오류가 발생했습니다. 페이지를 새로고침해 주세요.</p>
        <button type="button" onClick={this.handleReload} className="mt-5 inline-flex h-10 items-center justify-center rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground">새로고침</button>
      </div>
    </div>
  }
}
function isUnconfirmedEmailUser(user: { identities?: Array<{ provider?: string | null }> | null; email_confirmed_at?: string | null }) { return (user.identities ?? []).some((identity) => identity.provider === 'email') && !user.email_confirmed_at; }
function DashboardRoute() { const { user, session, loading, onboardingCompleted, passwordStatus, refreshSession } = useAuth(); const [checkingSession, setCheckingSession] = useState(false); const [sessionCheckComplete, setSessionCheckComplete] = useState(false); useEffect(() => { let mounted = true; if (loading || user || sessionCheckComplete) return; setCheckingSession(true); const recoverSession = async () => { try { await refreshSession(); } finally { if (mounted) { setCheckingSession(false); setSessionCheckComplete(true); } } }; void recoverSession(); return () => { mounted = false; }; }, [loading, user, sessionCheckComplete, refreshSession]); if (loading || checkingSession || (session && onboardingCompleted === null)) return <FullScreenLoader />; if (!user) return <Redirect to="/login" />; if (isUnconfirmedEmailUser(user)) return <Redirect to={`/verify-email?email=${encodeURIComponent(user.email ?? '')}`} />; if (passwordStatus.isSocialAccount && !passwordStatus.configured) return <Redirect to="/signup" />; if (passwordStatus.isSocialAccount && !passwordStatus.verified) return <Redirect to="/password-verify" />; if (!onboardingCompleted) return <Redirect to="/signup" />; return <DashboardLayout><Switch>
      <Route path="/dashboard/items/:id/qr" component={DashboardItemQrPage} />
      <Route path="/dashboard/items/:id/scans/:scanId/edit" component={DashboardEditScanPage} />
      <Route path="/dashboard/items/:id/scans" component={DashboardItemScansPage} />
      <Route path="/dashboard" component={DashboardHomePage} />
      <Route path="/dashboard/messages" component={DashboardMessagesPage} />
      <Route path="/dashboard/activity" component={DashboardActivityPage} />
      <Route path="/dashboard/items" component={DashboardItemsPage} />
      <Route path="/dashboard/register" component={DashboardRegisterPage} />
      <Route path="/dashboard/transfers" component={DashboardTransfersPage} />
      <Route path="/dashboard/settings" component={DashboardSettingsPage} />
      <Route component={NotFound} />
    </Switch></DashboardLayout>; }
function SignupRoute() { const { user, loading, onboardingCompleted, passwordStatus } = useAuth(); if (loading) return <FullScreenLoader />; if (!user) return <Redirect to="/login" />; if (isUnconfirmedEmailUser(user)) return <Redirect to={`/verify-email?email=${encodeURIComponent(user.email ?? '')}`} />; if (onboardingCompleted && passwordStatus.configured) return <Redirect to={passwordStatus.isSocialAccount && !passwordStatus.verified ? "/password-verify" : "/dashboard"} />; return <SignupPage />; }
function PasswordVerifyRoute() { const { user, loading, passwordStatus } = useAuth(); if (loading) return <FullScreenLoader />; if (!user) return <Redirect to="/login" />; if (!passwordStatus.isSocialAccount) return <Redirect to="/dashboard" />; if (!passwordStatus.configured) return <Redirect to="/signup" />; if (passwordStatus.verified) return <Redirect to="/dashboard" />; return <PasswordVerifyPage />; }
function PasswordSettingsRoute() { const { user, loading, passwordStatus } = useAuth(); if (loading) return <FullScreenLoader />; if (!user) return <Redirect to="/login" />; if (isUnconfirmedEmailUser(user)) return <Redirect to={`/verify-email?email=${encodeURIComponent(user.email ?? '')}`} />; if (passwordStatus.isSocialAccount && !passwordStatus.verified) return <Redirect to="/password-verify" />; return <PasswordSettingsPage />; }
function AdminLoginRoute() { return <AdminAuthProvider><AdminLoginPage /></AdminAuthProvider>; }
function AdminProtectedRoute({ component: Component }: { component: ComponentType }) { const { user, loading, isAdmin } = useAdminAuth(); if (loading) return <FullScreenLoader />; if (!user) return <Redirect to="/admin/login" />; if (!isAdmin) return <Redirect to="/admin/login?error=not_admin" />; return <Component />; }
function AdminRoute({ component: Component }: { component: React.ComponentType }) { return <AdminAuthProvider><AdminProtectedRoute component={Component} /></AdminAuthProvider>; }
function Router() { return <Switch><Route path="/"><Redirect to="/landing" /></Route><Route path="/landing" component={LandingPage} /><Route path="/maintenance" component={MaintenancePage} /><Route path="/login" component={LoginPage} /><Route path="/auth/callback" component={AuthCallbackPage} /><Route path="/email-signup" component={EmailSignupPage} /><Route path="/verify-email" component={VerifyEmailPage} /><Route path="/forgot-password" component={ForgotPasswordPage} /><Route path="/update-password" component={UpdatePasswordPage} /><Route path="/signup" component={SignupRoute} /><Route path="/password-verify" component={PasswordVerifyRoute} /><Route path="/password-settings" component={PasswordSettingsRoute} /><Route path="/help" component={HelpPage} /><Route path="/contact" component={ContactPage} /><Route path="/terms"><LegalDocumentPage documentType="terms" /></Route><Route path="/privacy"><LegalDocumentPage documentType="privacy" /></Route><Route path="/scan/:qrToken/contact" component={ScanContactPage} /><Route path="/scan/:qrToken" component={ScanPage} /><Route path="/admin/login" component={AdminLoginRoute} /><Route path="/admin/maintenance"><AdminRoute component={AdminMaintenancePage} /></Route><Route path="/admin/users/:id"><AdminRoute component={AdminUsersPage} /></Route><Route path="/admin/users"><AdminRoute component={AdminUsersPage} /></Route><Route path="/admin/items/:id"><AdminRoute component={AdminItemsPage} /></Route><Route path="/admin/items"><AdminRoute component={AdminItemsPage} /></Route><Route path="/admin/scans/:id"><AdminRoute component={AdminScansPage} /></Route><Route path="/admin/scans"><AdminRoute component={AdminScansPage} /></Route><Route path="/admin/messages/:id"><AdminRoute component={AdminMessagesPage} /></Route><Route path="/admin/messages"><AdminRoute component={AdminMessagesPage} /></Route><Route path="/admin/settings"><AdminRoute component={AdminSettingsPage} /></Route><Route path="/admin/admins"><AdminRoute component={AdminAdminsPage} /></Route><Route path="/admin"><AdminRoute component={AdminDashboardPage} /></Route><Route path="/dashboard"><DashboardRoute /></Route><Route path="/dashboard/:rest*"><DashboardRoute /></Route><Route component={NotFound} /></Switch>; }
function ScrollToTop() { const [location] = useLocation(); useEffect(() => { window.scrollTo(0, 0); }, [location]); return null; }

function App() { useEffect(() => { const handleLegalLinkClick = (event: MouseEvent) => { if (!window.location.pathname.startsWith('/dashboard/settings')) return; const target = event.target as HTMLElement | null; const button = target?.closest('button'); const text = button?.textContent?.replace(/\s+/g, ''); if (text?.includes('개인정보처리방침')) { event.preventDefault(); window.history.pushState({}, '', '/privacy'); window.dispatchEvent(new PopStateEvent('popstate')); } else if (text?.includes('도움말및지원')) { event.preventDefault(); window.history.pushState({}, '', '/help'); window.dispatchEvent(new PopStateEvent('popstate')); } }; document.addEventListener('click', handleLegalLinkClick); return () => { document.removeEventListener('click', handleLegalLinkClick); }; }, []); return <AppErrorBoundary><QueryClientProvider client={queryClient}><ScrollToTop /><ThemeProvider attribute="class" defaultTheme="light" enableSystem><AuthProvider><LanguageProvider><TooltipProvider><MaintenanceGate><ServiceFeatureGate><Router /></ServiceFeatureGate></MaintenanceGate><Toaster /></TooltipProvider></LanguageProvider></AuthProvider></ThemeProvider></QueryClientProvider></AppErrorBoundary>; }
export default App;
