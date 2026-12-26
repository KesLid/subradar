import { useCallback, useEffect, useState } from 'react';
import { AppShell } from './components/AppShell';
import { apiRequest } from './lib/api';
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
  const [fxRates, setFxRates] = useState<Record<string, number>>({ USD: 3.98, EUR: 4.28 });

  const [authModalMode, setAuthModalMode] = useState<'login' | 'register' | null>(null);
  const [demoLoading, setDemoLoading] = useState(false);

  const [activeTab, setActiveTab] = useState<AppTab>('dashboard');
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [subscriptions, setSubscriptions] = useState<SubscriptionItem[]>([]);
  const [dataLoading, setDataLoading] = useState(false);

  const loadWorkspaceData = useCallback(async () => {
    setDataLoading(true);
    try {
      const [sumRes, subRes] = await Promise.all([
        apiRequest<DashboardSummary>('/api/dashboard/summary'),
        apiRequest<{ subscriptions: SubscriptionItem[] }>('/api/subscriptions'),
      ]);
      setSummary(sumRes);
      setSubscriptions(subRes.subscriptions);
    } finally {
      setDataLoading(false);
    }
  }, []);

  useEffect(() => {
    apiRequest<{
      user: User;
      organization: Organization;
      fxRates: Record<string, number>;
    }>('/api/auth/me')
      .then((res) => {
        setUser(res.user);
        setOrganization(res.organization);
        if (res.fxRates) setFxRates(res.fxRates);
      })
      .catch(() => {
        // Not logged in — show public landing page
      })
      .finally(() => setBootstrapping(false));
  }, []);

  useEffect(() => {
    if (user) {
      loadWorkspaceData();
    }
  }, [user, loadWorkspaceData]);

  async function handleLaunchDemo(role: 'ADMIN' | 'FINANCE' | 'IT_SECURITY' = 'ADMIN') {
    setDemoLoading(true);
    try {
      const res = await apiRequest<{ user: User; organization: Organization }>('/api/auth/demo', {
        method: 'POST',
        body: JSON.stringify({ role }),
      });
      setUser(res.user);
      setOrganization(res.organization);
      setAuthModalMode(null);
      setActiveTab('dashboard');
    } finally {
      setDemoLoading(false);
    }
  }

  async function handleLogout() {
    await apiRequest('/api/auth/logout', { method: 'POST' });
    setUser(null);
    setOrganization(null);
    setSummary(null);
    setSubscriptions([]);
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
          onLaunchDemo={handleLaunchDemo}
          onOpenAuth={(mode) => setAuthModalMode(mode)}
          demoLoading={demoLoading}
        />
        {authModalMode && (
          <AuthModal
            initialMode={authModalMode}
            onClose={() => setAuthModalMode(null)}
            onAuthenticated={(u, org) => {
              setUser(u);
              setOrganization(org);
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
      badges={{
        renewals: summary?.kpis.upcomingTrapsCount,
        zombies: summary?.kpis.zombieSeatsCount,
        missingInvoices: summary?.kpis.missingInvoicesCount,
        shadowIt: summary?.kpis.shadowItCount,
      }}
    >
      {activeTab === 'dashboard' && (
        <DashboardView data={summary} loading={dataLoading} onNavigate={setActiveTab} />
      )}
      {activeTab === 'subscriptions' && (
        <SubscriptionsView
          subscriptions={subscriptions}
          userRole={user.role}
          onRefresh={loadWorkspaceData}
        />
      )}
      {activeTab === 'renewals' && <RenewalsView subscriptions={subscriptions} />}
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
        <SecurityView currentUserId={user.id} userRole={user.role} />
      )}
    </AppShell>
  );
}
