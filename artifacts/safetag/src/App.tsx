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
import DashboardRegisterPage from '@/pages/dashboard-register';
import DashboardItemQrPage from '@/pages/dashboard-item-qr';
import DashboardSettingsPage from '@/pages/dashboard-settings';
import ScanPage from '@/pages/scan';
import ScanContactPage from '@/pages/scan-contact';
import DashboardMessagesPage from '@/pages/dashboard-messages';
import DashboardLayout from '@/components/layout/dashboard-layout';
import { AuthProvider, useAuth } from '@/hooks/use-auth';

const queryClient = new QueryClient();

function FullScreenLoader() {
  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-background">
      <Loader2 className="h-8 w-8 animate-spin text-primary" />
    </div>
  );
}

/** Wraps dashboard pages with the dashboard chrome and gates them behind authentication. */
function DashboardRoute({ component: Component }: { component: React.ComponentType }) {
  const { user, loading } = useAuth();

  if (loading) {
    return <FullScreenLoader />;
  }

  if (!user) {
    return <Redirect to="/login" />;
  }

  return (
    <DashboardLayout>
      <Component />
    </DashboardLayout>
  );
}

function Router() {
  return (
    <Switch>
      <Route path="/">
        <Redirect to="/landing" />
      </Route>
      <Route path="/landing" component={LandingPage} />
      <Route path="/login" component={LoginPage} />
      {/* Public QR scan flow — no login required. */}
      <Route path="/scan/:qrToken/contact" component={ScanContactPage} />
      <Route path="/scan/:qrToken" component={ScanPage} />
      <Route path="/dashboard">
        <DashboardRoute component={DashboardHomePage} />
      </Route>
      <Route path="/dashboard/messages">
        <DashboardRoute component={DashboardMessagesPage} />
      </Route>
      <Route path="/dashboard/items">
        <DashboardRoute component={DashboardItemsPage} />
      </Route>
      <Route path="/dashboard/register">
        <DashboardRoute component={DashboardRegisterPage} />
      </Route>
      <Route path="/dashboard/items/:id/qr">
        <DashboardRoute component={DashboardItemQrPage} />
      </Route>
      <Route path="/dashboard/settings">
        <DashboardRoute component={DashboardSettingsPage} />
      </Route>
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider attribute="class" defaultTheme="light" enableSystem>
        <AuthProvider>
          <TooltipProvider>
            <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, '')}>
              <Router />
            </WouterRouter>
            <Toaster />
          </TooltipProvider>
        </AuthProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}

export default App;
