import { useEffect, useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from '@/components/ui/toaster';
import { TooltipProvider } from '@/components/ui/tooltip';
import { Route, Switch, Redirect, Router as WouterRouter } from 'wouter';
import { ThemeProvider } from 'next-themes';
import { Loader2 } from 'lucide-react';

import NotFound from '@/pages/not-found';
import LandingPage from '@/pages/landing';
import LoginPage from '@/pages/login';
import SignupPage from '@/pages/signup';
import HelpPage from '@/pages/help';
import ContactPage from '@/pages/contact';
import DashboardHomePage from '@/pages/dashboard-home';
import DashboardItemsPage from '@/pages/dashboard-items';
import DashboardActivityPage from '@/pages/dashboard-activity';
import DashboardRegisterPage from '@/pages/dashboard-register';
import DashboardItemQrPage from '@/pages/dashboard-item-qr';
import DashboardItemScansPage from '@/pages/dashboard-item-scans';
import DashboardEditScanPage from '@/pages/dashboard-edit-scan';
import DashboardSettingsPage from '@/pages/dashboard-settings';
import ScanPage from '@/pages/scan';
import ScanContactPage from '@/pages/scan-contact';
import DashboardMessagesPage from '@/pages/dashboard-messages';
import AdminLoginPage from '@/pages/admin-login';
import AdminDashboardPage from '@/pages/admin-dashboard';
import AdminUsersPage from '@/pages/admin-users';
import AdminItemsPage from '@/pages/admin-items';
import AdminScansPage from '@/pages/admin-scans';
import AdminMessagesPage from '@/pages/admin-messages';
import AdminSettingsPage from '@/pages/admin-settings';
import { LegalDocumentPage } from '@/pages/legal-document';
import { privacyDocument, termsDocument } from '@/pages/legal-documents';
import DashboardLayout from '@/components/layout/dashboard-layout';
import { AuthProvider, useAuth } from '@/hooks/use-auth';
import { AdminAuthProvider, useAdminAuth } from '@/hooks/use-admin-auth';
import { LanguageProvider } from '@/lib/language';

const queryClient = new QueryClient();

function FullScreenLoader() { return <div className="min-h-screen w-full flex items-center justify-center bg-background"><Loader2 className="h-8 w-8 animate-spin text-primary" /> </div>; }
function DashboardRoute({ component: Component }: { component: React.ComponentType }) {
  const { user, session, loading, onboardingCompleted, refreshSession } = useAuth();
  const [checkingSession, setCheckingSession] = useState(false);
  const [sessionCheckComplete, setSessionCheckComplete] = useState(false);
  useEffect(() => { let mounted = true; if (loading || user || sessionCheckComplete) return; setCheckingSession(true); const recoverSession = async () => { try { await refreshSession(); } finally { if (mounted) { setCheckingSession(false); setSessionCheckComplete(true); } } }; void recoverSession(); return () => { mounted = false; }; }, [loading, user, sessionCheckComplete, refreshSession]);
  if (loading || checkingSession || (session && onboardingCompleted === null)) return <FullScreenLoader />;
  if (!user) return <Redirect to="/login" />;
  if (!onboardingCompleted) return <Redirect to="/signup" />;
  return <DashboardLayout><Component /></DashboardLayout>;
}
function SignupRoute() { const { user, loading, onboardingCompleted } = useAuth(); if (loading) return <FullScreenLoader />; if (!user) return <Redirect to="/login" />; if (onboardingCompleted) return <Redirect to="/dashboard" />; return <SignupPage />; }
function AdminLoginRoute() { return <AdminAuthProvider><AdminLoginPage /></AdminAuthProvider>; }
function AdminProtectedRoute({ component: Component }: { component: React.ComponentType }) {
  const { user, loading, isAdmin, signOut } = useAdminAuth(); const [denyingAccess, setDenyingAccess] = useState(false);
  useEffect(() => { if (loading || !user || isAdmin || denyingAccess) return; setDenyingAccess(true); void signOut().finally(() => { window.location.assign(`${import.meta.env.BASE_URL}admin/login?error=not_admin`); }); }, [loading, user, isAdmin, denyingAccess, signOut]);
  if (loading || denyingAccess) return <FullScreenLoader />; if (!user) return <Redirect to="/admin/login" />; if (!isAdmin) return <FullScreenLoader />; return <Component />;
}
function AdminRoute({ component: Component }: { component: React.ComponentType }) { return <AdminAuthProvider><AdminProtectedRoute component={Component} /></AdminAuthProvider>; }
function Router() { return <Switch>
  <Route path="/"><Redirect to="/landing" /></Route>
  <Route path="/landing" component={LandingPage} />
  <Route path="/login" component={LoginPage} />
  <Route path="/signup" component={SignupRoute} />
  <Route path="/help" component={HelpPage} />
  <Route path="/contact" component={ContactPage} />
  <Route path="/terms"><LegalDocumentPage document={termsDocument} /></Route>
  <Route path="/privacy"><LegalDocumentPage document={privacyDocument} /></Route>
  <Route path="/scan/:qrToken/contact" component={ScanContactPage} />
  <Route path="/scan/:qrToken" component={ScanPage} />
  <Route path="/admin/login" component={AdminLoginRoute} />
  <Route path="/admin/users/:id"><AdminRoute component={AdminUsersPage} /></Route>
  <Route path="/admin/users"><AdminRoute component={AdminUsersPage} /></Route>
  <Route path="/admin/items/:id"><AdminRoute component={AdminItemsPage} /></Route>
  <Route path="/admin/items"><AdminRoute component={AdminItemsPage} /></Route>
  <Route path="/admin/scans/:id"><AdminRoute component={AdminScansPage} /></Route>
  <Route path="/admin/scans"><AdminRoute component={AdminScansPage} /></Route>
  <Route path="/admin/messages"><AdminRoute component={AdminMessagesPage} /></Route>
  <Route path="/admin/settings"><AdminRoute component={AdminSettingsPage} /></Route>
  <Route path="/admin"><AdminRoute component={AdminDashboardPage} /></Route>
  <Route path="/dashboard"><DashboardRoute component={DashboardHomePage} /></Route>
  <Route path="/dashboard/messages"><DashboardRoute component={DashboardMessagesPage} /></Route>
  <Route path="/dashboard/activity"><DashboardRoute component={DashboardActivityPage} /></Route>
  <Route path="/dashboard/items"><DashboardRoute component={DashboardItemsPage} /></Route>
  <Route path="/dashboard/register"><DashboardRoute component={DashboardRegisterPage} /></Route>
  <Route path="/dashboard/items/:id/qr"><DashboardRoute component={DashboardItemQrPage} /></Route>
  <Route path="/dashboard/items/:id/scans/:scanId/edit"><DashboardRoute component={DashboardEditScanPage} /></Route>
  <Route path="/dashboard/items/:id/scans"><DashboardRoute component={DashboardItemScansPage} /></Route>
  <Route path="/dashboard/settings"><DashboardRoute component={DashboardSettingsPage} /></Route>
  <Route component={NotFound} />
</Switch>; }
function App() {
  useEffect(() => { const handleLegalLinkClick = (event: MouseEvent) => { if (!window.location.pathname.startsWith('/dashboard/settings')) return; const target = event.target as HTMLElement | null; const button = target?.closest('button'); const text = button?.textContent?.replace(/\s+/g, ''); if (text?.includes('개인정보처리방침')) { event.preventDefault(); window.history.pushState({}, '', '/privacy'); window.dispatchEvent(new PopStateEvent('popstate')); } else if (text?.includes('도움말및지원')) { event.preventDefault(); window.history.pushState({}, '', '/help'); window.dispatchEvent(new PopStateEvent('popstate')); } }; document.addEventListener('click', handleLegalLinkClick); return () => { document.removeEventListener('click', handleLegalLinkClick); }; }, []);
  return <QueryClientProvider client={queryClient}><ThemeProvider attribute="class" defaultTheme="light" enableSystem><AuthProvider><LanguageProvider><TooltipProvider><WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, '')}><Router /></WouterRouter><Toaster /></TooltipProvider></LanguageProvider></AuthProvider></ThemeProvider></QueryClientProvider>;
}
export default App;
