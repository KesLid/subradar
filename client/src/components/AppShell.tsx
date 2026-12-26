import { useEffect, useState, type ReactNode } from 'react';
import {
  Radar,
  LayoutDashboard,
  Layers,
  CalendarClock,
  UserX,
  FileSpreadsheet,
  ReceiptText,
  ShieldCheck,
  LogOut,
  Menu,
  X,
  AlertTriangle,
  RefreshCw,
} from 'lucide-react';
import { formatNip } from '../lib/api';
import type { AppTab, Organization, User } from '../types';

interface AppShellProps {
  user: User;
  organization: Organization;
  fxRates: Record<string, number>;
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
  onLogout: () => Promise<void>;
  workspaceError?: string | null;
  onRetryWorkspace?: () => Promise<void>;
  badges: {
    renewals?: number;
    zombies?: number;
    missingInvoices?: number;
    shadowIt?: number;
  };
  children: ReactNode;
}

const ROLE_LABELS: Record<string, string> = {
  ADMIN: 'CFO / Admin',
  FINANCE: 'Księgowość',
  IT_SECURITY: 'IT Security',
  VIEWER: 'Podgląd',
};

export function AppShell({
  user,
  organization,
  fxRates,
  activeTab,
  onSelectTab,
  onLogout,
  workspaceError,
  onRetryWorkspace,
  badges,
  children,
}: AppShellProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileMenuOpen]);

  const employeeCount = organization.employeeCount ?? organization.employee_count;

  async function handleLogoutClick() {
    setLoggingOut(true);
    try {
      await onLogout();
    } finally {
      setLoggingOut(false);
    }
  }

  const navItems: Array<{
    id: AppTab;
    label: string;
    icon: typeof LayoutDashboard;
    badge?: number;
    badgeTone?: 'rust' | 'teal';
  }> = [
    { id: 'dashboard', label: 'Pulpit CFO', icon: LayoutDashboard },
    {
      id: 'subscriptions',
      label: 'Rejestr SaaS i Shadow IT',
      icon: Layers,
      badge: badges.shadowIt,
      badgeTone: 'rust',
    },
    {
      id: 'renewals',
      label: 'Tarcza Odnowień',
      icon: CalendarClock,
      badge: badges.renewals,
      badgeTone: 'rust',
    },
    {
      id: 'people',
      label: 'Offboarding i Zombie',
      icon: UserX,
      badge: badges.zombies,
      badgeTone: 'rust',
    },
    { id: 'import', label: 'Skaner CSV z banku', icon: FileSpreadsheet },
    {
      id: 'accounting',
      label: 'VAT-UE i KSeF',
      icon: ReceiptText,
      badge: badges.missingInvoices,
      badgeTone: 'rust',
    },
    { id: 'security', label: 'Bezpieczeństwo i Audyt', icon: ShieldCheck },
  ];

  const railContent = (
    <div className="flex h-full flex-col justify-between bg-[#0B3B38] text-white">
      <div>
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/15">
              <Radar className="h-4.5 w-4.5 text-teal-100" />
            </div>
            <div>
              <div className="text-base font-bold tracking-tight">SubRadar</div>
              <div className="text-[11px] text-teal-200/80">SaaS & Renewal OS</div>
            </div>
          </div>
          <button
            type="button"
            className="rounded p-1 text-teal-100 lg:hidden"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Zamknij menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="border-b border-white/10 px-5 py-3.5">
          <div className="truncate text-sm font-semibold text-white">{organization.name}</div>
          <div className="font-num mt-0.5 text-[11px] text-teal-200/85">
            NIP {formatNip(organization.nip)}
            {employeeCount !== undefined ? ` · ${employeeCount} os.` : ''}
          </div>
        </div>

        <nav className="space-y-1 p-3">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onSelectTab(item.id);
                  setMobileMenuOpen(false);
                }}
                className={`flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-left text-sm font-medium transition-colors ${
                  active
                    ? 'bg-white text-[#0B3B38] font-semibold shadow-xs'
                    : 'text-teal-50/90 hover:bg-white/10 hover:text-white'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className={`h-4 w-4 ${active ? 'text-[#0B4F4A]' : 'text-teal-200'}`} />
                  <span>{item.label}</span>
                </span>
                {item.badge !== undefined && item.badge > 0 && (
                  <span
                    className={`font-num rounded-full px-1.5 py-0.5 text-[11px] font-semibold ${
                      active
                        ? 'bg-[#C2410C] text-white'
                        : 'bg-[#C2410C]/90 text-white'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      <div className="border-t border-white/10 p-4">
        <div className="rounded-lg bg-white/8 p-3">
          <div className="truncate text-xs font-semibold text-white">{user.fullName}</div>
          <div className="mt-0.5 flex items-center justify-between">
            <span className="truncate text-[11px] text-teal-200">{ROLE_LABELS[user.role] ?? user.role}</span>
            <button
              type="button"
              disabled={loggingOut}
              onClick={handleLogoutClick}
              className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-medium text-teal-100 hover:bg-white/15 disabled:opacity-60"
              title="Wyloguj się"
            >
              <LogOut className="h-3.5 w-3.5" />
              {loggingOut ? '...' : 'Wyjdź'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#F6F8FA]">
      {/* Desktop rail */}
      <aside className="hidden w-64 shrink-0 lg:fixed lg:inset-y-0 lg:block">
        {railContent}
      </aside>

      {/* Mobile drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="w-64">{railContent}</div>
          <div
            className="flex-1 bg-slate-900/40"
            onClick={() => setMobileMenuOpen(false)}
          />
        </div>
      )}

      {/* Main ledger workspace */}
      <div className="flex min-w-0 flex-1 flex-col lg:pl-64">
        <header className="sticky top-0 z-20 flex items-center justify-between border-b border-[#D9E2EC] bg-white px-4 py-3 sm:px-7">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-lg border border-[#D9E2EC] p-1.5 text-[#0F172A] lg:hidden"
              aria-label="Otwórz menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="text-sm font-semibold text-[#0F172A]">
              {navItems.find((n) => n.id === activeTab)?.label}
            </div>
          </div>

          <div className="flex items-center gap-3 text-xs">
            <div className="hidden items-center gap-3 rounded-lg border border-[#D9E2EC] bg-[#F6F8FA] px-3 py-1.5 text-[#475569] sm:flex">
              <span>NBP Tabela A:</span>
              <span className="font-num font-semibold text-[#0F172A]">
                USD {(fxRates.USD ?? 3.98).toFixed(2)} zł
              </span>
              <span className="text-[#CBD5E1]">|</span>
              <span className="font-num font-semibold text-[#0F172A]">
                EUR {(fxRates.EUR ?? 4.28).toFixed(2)} zł
              </span>
            </div>
            <span className="rounded-md bg-[#EDF1F5] px-2.5 py-1.5 font-semibold text-[#0B4F4A]">
              {ROLE_LABELS[user.role] ?? user.role}
            </span>
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-7">
          {workspaceError && activeTab !== 'dashboard' && (
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
              <span className="flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                {workspaceError}
              </span>
              {onRetryWorkspace && (
                <button
                  type="button"
                  onClick={() => void onRetryWorkspace()}
                  className="inline-flex items-center gap-1.5 rounded-md border border-red-300 bg-white px-2.5 py-1 text-xs font-semibold text-red-700 hover:bg-red-100"
                >
                  <RefreshCw className="h-3 w-3" />
                  Odśwież
                </button>
              )}
            </div>
          )}
          {children}
        </main>
      </div>
    </div>
  );
}
