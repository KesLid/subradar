import { useCallback, useEffect, useState } from 'react';
import { AppShell } from './components/AppShell';
import { ApiError, apiRequest, normalizeOrganization } from './lib/api';
import { AccountingView } from './pages/AccountingView';
import { AuthModal } from './pages/AuthModal';
import { DashboardView } from './pages/DashboardView';
import { ImportView } from './pages/ImportView';
import { LandingPage } from './pages/LandingPage';
import { PeopleView } from './pages/PeopleView';
import { RenewalsView } from './pages/RenewalsView';
import { SecurityView } from './pages/SecurityView';
import { SubscriptionsView } from './pages/SubscriptionsView';
import type {
  AppTab,
  DashboardSummary,
  Organization,
  SubscriptionItem,
  User,
} from './types';

export function App() {
  const [bootstrapping, setBootstrapping] = useState(true);
  const [user, setUser] = useState<User | null>(null);
  const [organization, setOrganization] = useState<Organization | null>(null);
  const [fxRates, setFxRates] = useState<Record<string, number>>({
    PLN: 1,
    USD: 3.98,
    EUR: 4.28,
    GBP: 5.02,
  });

  const [authModalMode, setAuthModalMode] = useState<'login' | 'register' | null>(null);
  const [demoLoading, setDemoLoading] = useState(false);
  const [demoError, setDemoError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<AppTab>('dashboard');
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [subscriptions, setSubscriptions] = useState<SubscriptionItem[]>([]);
  const [dataLoading, setDataLoading] = useState(false);
  const [workspaceError, setWorkspaceError] = useState<string | null>(null);

  const clearSessionState = useCallback(() => {
    setUser(null);
    setOrganization(null);
    setSummary(null);
    setSubscriptions([]);
    setWorkspaceError(null);
  }, []);

  const refreshSession = useCallback(async () => {
    try {
      const res = await apiRequest<{
        user: User;
        organization: Organization;
        fxRates: Record<string, number>;
      }>('/api/auth/me');
      setUser(res.user);
      setOrganization(normalizeOrganization(res.organization));
      if (res.fxRates) setFxRates(res.fxRates);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        clearSessionState();
      }
    }
  }, [clearSessionState]);

  const loadWorkspaceData = useCallback(async () => {
    setDataLoading(true);
    setWorkspaceError(null);
    try {
      const [sumRes, subRes] = await Promise.all([
        apiRequest<DashboardSummary>('/api/dashboard/summary'),
        apiRequest<{ subscriptions: SubscriptionItem[] }>('/api/subscriptions'),
      ]);
      setSummary(sumRes);
      setSubscriptions(subRes.subscriptions);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        clearSessionState();
        return;
      }
      setWorkspaceError(
        err instanceof Error
          ? err.message
          : 'Nie udało się załadować danych organizacji. Spróbuj odświeżyć.'
      );
    } finally {
      setDataLoading(false);
    }
  }, [clearSessionState]);

  useEffect(() => {
    apiRequest<{
      user: User;
      organization: Organization;
      fxRates: Record<string, number>;
    }>('/api/auth/me')
      .then((res) => {
        setUser(res.user);
        setOrganization(normalizeOrganization(res.organization));
        if (res.fxRates) setFxRates(res.fxRates);
      })
      .catch(() => {
        // Not logged in — show public landing page
      })
      .finally(() => setBootstrapping(false));
  }, []);

  useEffect(() => {
    if (user) {
      void loadWorkspaceData();
    }
  }, [user, loadWorkspaceData]);

  async function handleLaunchDemo(role: 'ADMIN' | 'FINANCE' | 'IT_SECURITY' = 'ADMIN') {
    setDemoLoading(true);
    setDemoError(null);
    try {
      const res = await apiRequest<{ user: User; organization: Organization }>('/api/auth/demo', {
        method: 'POST',
        body: JSON.stringify({ role }),
      });
      setUser(res.user);
      setOrganization(normalizeOrganization(res.organization));
      setAuthModalMode(null);
      setActiveTab('dashboard');
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Nie udało się uruchomić środowiska demo.';
      setDemoError(msg);
      throw err;
    } finally {
      setDemoLoading(false);
    }
  }

  async function handleLogout() {
    try {
      await apiRequest('/api/auth/logout', { method: 'POST' });
    } catch {
      // Clear local session state even if server request fails
    } finally {
      clearSessionState();
    }
  }

  if (bootstrapping) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F6F8FA] text-sm font-medium text-[#475569]">
        Ładowanie SubRadar...
      </div>
    );
  }

  if (!user || !organization) {
    return (
      <>
        <LandingPage
          onLaunchDemo={async (role) => {
            try {
              await handleLaunchDemo(role);
            } catch {
              // Error already captured in demoError state
            }
          }}
          onOpenAuth={(mode) => {
            setDemoError(null);
            setAuthModalMode(mode);
          }}
          demoLoading={demoLoading}
          demoError={demoError}
          onDismissDemoError={() => setDemoError(null)}
        />
        {authModalMode && (
          <AuthModal
            initialMode={authModalMode}
            demoLoading={demoLoading}
            onClose={() => setAuthModalMode(null)}
            onAuthenticated={(u, org) => {
              setDemoError(null);
              setUser(u);
              setOrganization(normalizeOrganization(org));
              setAuthModalMode(null);
              setActiveTab('dashboard');
            }}
            onLaunchDemo={handleLaunchDemo}
          />
        )}
      </>
    );
  }

  return (
    <AppShell
      user={user}
      organization={organization}
      fxRates={fxRates}
      activeTab={activeTab}
      onSelectTab={setActiveTab}
      onLogout={handleLogout}
      workspaceError={workspaceError}
      onRetryWorkspace={loadWorkspaceData}
      badges={{
        renewals: summary?.kpis.upcomingTrapsCount,
        zombies: summary?.kpis.zombieSeatsCount,
        missingInvoices: summary?.kpis.missingInvoicesCount,
        shadowIt: summary?.kpis.shadowItCount,
      }}
    >
      {activeTab === 'dashboard' && (
        <DashboardView
          data={summary}
          loading={dataLoading}
          error={workspaceError}
          onRetry={loadWorkspaceData}
          onNavigate={setActiveTab}
        />
      )}
      {activeTab === 'subscriptions' && (
        <SubscriptionsView
          subscriptions={subscriptions}
          userRole={user.role}
          onRefresh={loadWorkspaceData}
        />
      )}
      {activeTab === 'renewals' && (
        <RenewalsView subscriptions={subscriptions} onNavigate={setActiveTab} />
      )}
      {activeTab === 'people' && (
        <PeopleView userRole={user.role} onGlobalRefresh={loadWorkspaceData} />
      )}
      {activeTab === 'import' && (
        <ImportView userRole={user.role} onGlobalRefresh={loadWorkspaceData} />
      )}
      {activeTab === 'accounting' && (
        <AccountingView userRole={user.role} onGlobalRefresh={loadWorkspaceData} />
      )}
      {activeTab === 'security' && (
        <SecurityView
          currentUserId={user.id}
          userRole={user.role}
          onCurrentUserRoleChanged={refreshSession}
        />
      )}
    </AppShell>
  );
}
