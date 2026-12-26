import { useCallback, useEffect, useState } from 'react';
import { ShieldCheck, Lock, LogOut, Activity, AlertTriangle, RefreshCw, X } from 'lucide-react';
import { apiRequest } from '../lib/api';
import type { UserRole } from '../types';

interface SecurityViewProps {
  currentUserId: string;
  userRole: UserRole;
  onCurrentUserRoleChanged?: () => Promise<void>;
}

interface SecurityOverview {
  users: Array<{
    id: string;
    email: string;
    full_name: string;
    role: UserRole;
    failed_login_attempts: number;
    locked_until?: string | null;
    last_login_at: string | null;
  }>;
  activeSessionsCount: number;
  securityControls: Array<{ id: string; name: string; status: string }>;
  auditLogs: Array<{
    id: string;
    actor_email: string;
    action: string;
    resource_type: string;
    resource_id: string | null;
    details_json: string;
    ip_address: string;
    severity: 'INFO' | 'WARN' | 'SECURITY';
    created_at: string;
  }>;
}

type MessageBanner = { type: 'success' | 'error'; text: string };

export function SecurityView({
  currentUserId,
  userRole,
  onCurrentUserRoleChanged,
}: SecurityViewProps) {
  const [data, setData] = useState<SecurityOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [severityFilter, setSeverityFilter] = useState('');
  const [message, setMessage] = useState<MessageBanner | null>(null);
  const [updatingUserId, setUpdatingUserId] = useState<string | null>(null);
  const [revokingSessions, setRevokingSessions] = useState(false);

  const loadSecurity = useCallback(async (sev: string) => {
    setLoading(true);
    setLoadError(null);
    try {
      const query = sev ? `?severity=${encodeURIComponent(sev)}` : '';
      const res = await apiRequest<SecurityOverview>(`/api/security/overview${query}`);
      setData(res);
    } catch (err) {
      setLoadError(
        err instanceof Error ? err.message : 'Nie udało się pobrać danych bezpieczeństwa i audytu.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError(null);
    const query = severityFilter ? `?severity=${encodeURIComponent(severityFilter)}` : '';
    apiRequest<SecurityOverview>(`/api/security/overview${query}`)
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err) => {
        if (active) {
          setLoadError(
            err instanceof Error
              ? err.message
              : 'Nie udało się pobrać danych bezpieczeństwa i audytu.'
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [severityFilter]);

  async function handleRoleChange(userId: string, role: UserRole) {
    setUpdatingUserId(userId);
    setMessage(null);
    try {
      await apiRequest(`/api/security/users/${userId}/role`, {
        method: 'PATCH',
        body: JSON.stringify({ role }),
      });
      setMessage({
        type: 'success',
        text: 'Zaktualizowano uprawnienia RBAC i zapisano zdarzenie w rejestrze audytowym.',
      });
      await loadSecurity(severityFilter);
      if (userId === currentUserId && onCurrentUserRoleChanged) {
        await onCurrentUserRoleChanged();
      }
    } catch (err) {
      setMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Błąd zmiany roli.',
      });
    } finally {
      setUpdatingUserId(null);
    }
  }

  async function handleRevokeOtherSessions() {
    setRevokingSessions(true);
    setMessage(null);
    try {
      const res = await apiRequest<{ revokedCount: number }>('/api/security/sessions/revoke-all', {
        method: 'POST',
      });
      setMessage({
        type: 'success',
        text: `Unieważniono ${res.revokedCount} innych aktywnych sesji użytkownika.`,
      });
      await loadSecurity(severityFilter);
    } catch (err) {
      setMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Nie udało się unieważnić innych sesji.',
      });
    } finally {
      setRevokingSessions(false);
    }
  }

  if (!data && loadError) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-center">
        <AlertTriangle className="mx-auto h-7 w-7 text-red-600" />
        <h2 className="mt-2 text-base font-bold text-red-900">
          Nie udało się załadować panelu bezpieczeństwa
        </h2>
        <p className="mt-1 text-xs text-red-700">{loadError}</p>
        <button
          type="button"
          onClick={() => void loadSecurity(severityFilter)}
          className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-[#0B4F4A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0F766E]"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Spróbuj ponownie
        </button>
      </div>
    );
  }

  if (!data && loading) {
    return <div className="h-72 animate-pulse rounded-xl border border-[#D9E2EC] bg-white" />;
  }

  if (!data) return null;

  return (
    <div className="space-y-6">
      {loadError && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-medium text-red-700">
          {loadError}
        </div>
      )}

      {message && (
        <div
          className={`flex items-center justify-between rounded-lg border px-4 py-2.5 text-xs font-medium ${
            message.type === 'error'
              ? 'border-red-200 bg-red-50 text-red-700'
              : 'border-teal-200 bg-teal-50 text-[#0B4F4A]'
          }`}
        >
          <span>{message.text}</span>
          <button type="button" onClick={() => setMessage(null)} aria-label="Zamknij komunikat">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Security controls & sessions */}
      <div className="grid gap-6 lg:grid-cols-12">
        <section className="rounded-xl border border-[#D9E2EC] bg-white p-5 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4.5 w-4.5 text-[#0B4F4A]" />
              <h2 className="text-base font-bold text-[#0F172A]">
                Aktywne mechanizmy bezpieczeństwa aplikacji
              </h2>
            </div>
            <button
              type="button"
              disabled={revokingSessions}
              onClick={handleRevokeOtherSessions}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#D9E2EC] px-3 py-1.5 text-xs font-semibold text-[#C2410C] hover:bg-orange-50 disabled:opacity-60"
            >
              <LogOut className="h-3.5 w-3.5" />
              {revokingSessions
                ? 'Unieważnianie...'
                : `Wyloguj inne sesje (${data.activeSessionsCount})`}
            </button>
          </div>

          <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
            {data.securityControls.map((ctrl) => (
              <div
                key={ctrl.id}
                className="flex items-start gap-2 rounded-lg border border-[#EDF1F5] bg-[#F6F8FA] p-3 text-xs"
              >
                <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#15803D]" />
                <span className="font-medium text-[#1E293B]">{ctrl.name}</span>
              </div>
            ))}
          </div>
        </section>

        {/* RBAC Users */}
        <section className="rounded-xl border border-[#D9E2EC] bg-white p-5 lg:col-span-5">
          <h2 className="text-base font-bold text-[#0F172A]">Uprawnienia zespołu (RBAC)</h2>
          <p className="mt-0.5 text-xs text-[#64748B]">
            Egzekwowane po stronie serwera dla każdego zapytania API.
            {userRole !== 'ADMIN' && ' Zmiana ról wymaga roli ADMIN.'}
          </p>
          <div className="mt-4 divide-y divide-[#EDF1F5]">
            {data.users.map((u) => {
              const isLocked =
                Boolean(u.locked_until) && new Date(u.locked_until as string).getTime() > Date.now();
              return (
                <div key={u.id} className="flex items-center justify-between gap-2 py-2.5 text-xs">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 truncate font-semibold text-[#0F172A]">
                      <span className="truncate">
                        {u.full_name} {u.id === currentUserId && '(Ty)'}
                      </span>
                      {isLocked && (
                        <span className="shrink-0 rounded bg-red-100 px-1.5 py-0.5 text-[10px] font-bold text-red-700">
                          Zablokowane
                        </span>
                      )}
                    </div>
                    <div className="truncate text-[#64748B]">{u.email}</div>
                  </div>
                  {userRole === 'ADMIN' ? (
                    <select
                      aria-label={`Rola RBAC dla ${u.full_name}`}
                      disabled={updatingUserId === u.id}
                      value={u.role}
                      onChange={(e) => handleRoleChange(u.id, e.target.value as UserRole)}
                      className="rounded-md border border-[#D9E2EC] bg-white px-2 py-1 text-xs font-semibold text-[#0F172A] disabled:opacity-60"
                    >
                      <option value="ADMIN">ADMIN</option>
                      <option value="FINANCE">FINANCE</option>
                      <option value="IT_SECURITY">IT_SECURITY</option>
                      <option value="VIEWER">VIEWER</option>
                    </select>
                  ) : (
                    <span className="rounded bg-[#EDF1F5] px-2 py-1 font-semibold text-[#334155]">
                      {u.role}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* Immutable Audit Log */}
      <section className="overflow-hidden rounded-xl border border-[#D9E2EC] bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#D9E2EC] bg-[#F6F8FA] px-5 py-3.5">
          <div className="flex items-center gap-2">
            <Activity className="h-4 w-4 text-[#0B4F4A]" />
            <h2 className="text-sm font-bold text-[#0F172A]">
              Niezmienny Rejestr Audytowy (NIS2 / ISO 27001)
            </h2>
          </div>

          <div className="flex flex-wrap gap-1.5 text-xs">
            {[
              { id: '', label: 'Wszystkie' },
              { id: 'SECURITY', label: 'Bezpieczeństwo' },
              { id: 'WARN', label: 'Ostrzeżenia' },
              { id: 'INFO', label: 'Operacyjne' },
            ].map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setSeverityFilter(f.id)}
                className={`rounded-md px-2.5 py-1 font-semibold ${
                  severityFilter === f.id
                    ? 'bg-[#0B3B38] text-white'
                    : 'border border-[#D9E2EC] bg-white text-[#475569] hover:bg-[#EDF1F5]'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#D9E2EC] bg-white text-[#64748B]">
                <th className="px-4 py-2.5">Czas (UTC)</th>
                <th className="px-4 py-2.5">Poziom</th>
                <th className="px-4 py-2.5">Zdarzenie</th>
                <th className="px-4 py-2.5">Aktor</th>
                <th className="px-4 py-2.5">Szczegóły</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EDF1F5]">
              {data.auditLogs.map((log) => (
                <tr key={log.id} className="hover:bg-[#F6F8FA]">
                  <td className="font-num whitespace-nowrap px-4 py-2.5 text-[#475569]">
                    {log.created_at}
                  </td>
                  <td className="px-4 py-2.5">
                    <span
                      className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                        log.severity === 'SECURITY'
                          ? 'bg-red-100 text-red-700'
                          : log.severity === 'WARN'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-slate-100 text-[#475569]'
                      }`}
                    >
                      {log.severity}
                    </span>
                  </td>
                  <td className="font-num px-4 py-2.5 font-semibold text-[#0F172A]">
                    {log.action}
                  </td>
                  <td className="px-4 py-2.5 text-[#334155]">{log.actor_email}</td>
                  <td
                    className="font-num max-w-md truncate px-4 py-2.5 text-[11px] text-[#64748B]"
                    title={log.details_json}
                  >
                    {log.details_json}
                  </td>
                </tr>
              ))}
              {data.auditLogs.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-xs text-[#64748B]">
                    Brak zdarzeń audytowych dla wybranego filtra.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
