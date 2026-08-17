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
import DashboardHomePage from '@/pages/dashboard-home';
import DashboardItemsPage from '@/pages/dashboard-items';
import DashboardActivityPage from '@/pages/dashboard-activity';
import DashboardRegisterPage from '@/pages/dashboard-register';
import DashboardItemQrPage from '@/pages/dashboard-item-qr';
import DashboardSettingsPage from '@/pages/dashboard-settings';
import ScanPage from '@/pages/scan';
import ScanContactPage from '@/pages/scan-contact';
import DashboardMessagesPage from '@/pages/dashboard-messages';
import { LegalDocumentPage } from '@/pages/legal-document';
import { privacyDocument, termsDocument } from '@/pages/legal-documents';
import DashboardLayout from '@/components/layout/dashboard-layout';
import { AuthProvider, useAuth } from '@/hooks/use-auth';
import { LanguageProvider } from '@/lib/language';

const queryClient = new QueryClient();
const NAV_DEBUG = import.meta.env.VITE_NAV_DEBUG !== "false";
const navDebug = (label: string, payload?: Record<string, unknown>) => {
  if (NAV_DEBUG) console.info(`[NAV_DEBUG] ${label}`, payload ? JSON.stringify(payload) : "");
};

function FullScreenLoader() { return <div className="min-h-screen w-full flex items-center justify-center bg-background"><Loader2 className="h-8 w-8 animate-spin text-primary" /> </div>; }
function DashboardRoute({ component: Component }: { component: React.ComponentType }) {
  const { user, session, loading, refreshSession } = useAuth();
  const [checkingSession, setCheckingSession] = useState(false);
  const [sessionCheckComplete, setSessionCheckComplete] = useState(false);

  navDebug("dashboard guard", {
    loading,
    hasUser: Boolean(user),
    hasSession: Boolean(session),
    pathname: window.location.pathname,
    hasCode: new URLSearchParams(window.location.search).has("code"),
    hasState: new URLSearchParams(window.location.search).has("state"),
    hasError: new URLSearchParams(window.location.search).has("error") || new URLSearchParams(window.location.search).has("error_description"),
    hasHash: Boolean(window.location.hash),
    hashHasAccessToken: /(?:^|[&#])access_token=/.test(window.location.hash),
  });

  useEffect(() => {
    let mounted = true;

    if (loading || user || sessionCheckComplete) return;

    setCheckingSession(true);

    const recoverSession = async () => {
      try {
        await refreshSession();
      } finally {
        if (mounted) {
          setCheckingSession(false);
          setSessionCheckComplete(true);
        }
      }
    };

    void recoverSession();

    return () => {
      mounted = false;
    };
  }, [loading, user, sessionCheckComplete, refreshSession]);

  if (loading || checkingSession) return <FullScreenLoader />;
  if (!user) return <Redirect to="/login" />;
  return <DashboardLayout><Component /></DashboardLayout>;
}
function Router() { return <Switch>
  <Route path="/"><Redirect to="/landing" /></Route>
  <Route path="/landing" component={LandingPage} />
  <Route path="/login" component={LoginPage} />
  <Route path="/terms"><LegalDocumentPage document={termsDocument} /></Route>
  <Route path="/privacy"><LegalDocumentPage document={privacyDocument} /></Route>
  <Route path="/scan/:qrToken/contact" component={ScanContactPage} />
  <Route path="/scan/:qrToken" component={ScanPage} />
  <Route path="/dashboard"><DashboardRoute component={DashboardHomePage} /></Route>
  <Route path="/dashboard/messages"><DashboardRoute component={DashboardMessagesPage} /></Route>
  <Route path="/dashboard/activity"><DashboardRoute component={DashboardActivityPage} /></Route>
  <Route path="/dashboard/items"><DashboardRoute component={DashboardItemsPage} /></Route>
  <Route path="/dashboard/register"><DashboardRoute component={DashboardRegisterPage} /></Route>
  <Route path="/dashboard/items/:id/qr"><DashboardRoute component={DashboardItemQrPage} /></Route>
  <Route path="/dashboard/settings"><DashboardRoute component={DashboardSettingsPage} /></Route>
  <Route component={NotFound} />
</Switch>; }
function App() { useEffect(() => { const handleLegalLinkClick = (event: MouseEvent) => { if (!window.location.pathname.startsWith('/dashboard/settings')) return; const target = event.target as HTMLElement | null; const button = target?.closest('button'); if (button?.textContent?.replace(/\s+/g, '').includes('개인정보처리방침')) { event.preventDefault(); window.history.pushState({}, '', '/privacy'); window.dispatchEvent(new PopStateEvent('popstate')); } }; document.addEventListener('click', handleLegalLinkClick); return () => document.removeEventListener('click', handleLegalLinkClick); }, []); return <QueryClientProvider client={queryClient}><ThemeProvider attribute="class" defaultTheme="light" enableSystem><AuthProvider><LanguageProvider><TooltipProvider><WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, '')}><Router /></WouterRouter><Toaster /></TooltipProvider></LanguageProvider></AuthProvider></ThemeProvider></QueryClientProvider>; }
export default App;
