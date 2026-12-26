import { useCallback, useEffect, useState } from 'react';
import {
  UserX,
  ShieldAlert,
  CheckCircle2,
  PowerOff,
  RotateCcw,
  RefreshCw,
  AlertTriangle,
  UserPlus,
  X,
} from 'lucide-react';
import { apiRequest, formatDatePl, formatPln } from '../lib/api';
import type { EmployeeItem, UserRole } from '../types';

interface PeopleViewProps {
  userRole: UserRole;
  onGlobalRefresh: () => Promise<void>;
}

interface PeopleResponse {
  employees: EmployeeItem[];
  summary: {
    totalEmployees: number;
    offboardingOrLeftWithAccess: number;
    totalZombieMonthlyPln: number;
    totalZombieAnnualPln: number;
    totalReclaimedAnnualPln: number;
  };
}

type ToastBanner = { type: 'success' | 'error'; text: string };

const DEPARTMENTS = [
  'Engineering',
  'Design',
  'Sales',
  'Marketing',
  'Operations',
  'Security',
  'Finance',
];

export function PeopleView({ userRole, onGlobalRefresh }: PeopleViewProps) {
  const [data, setData] = useState<PeopleResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastBanner | null>(null);

  const [showAddModal, setShowAddModal] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [newEmp, setNewEmp] = useState({
    fullName: '',
    email: '',
    department: 'Engineering',
    jobTitle: '',
    status: 'ACTIVE' as 'ACTIVE' | 'OFFBOARDING' | 'LEFT',
  });

  const canOffboard = userRole === 'ADMIN' || userRole === 'IT_SECURITY';
  const canRevokeSeat = userRole === 'ADMIN' || userRole === 'IT_SECURITY' || userRole === 'FINANCE';

  const loadPeople = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const res = await apiRequest<PeopleResponse>('/api/people');
      setData(res);
    } catch (err) {
      setLoadError(
        err instanceof Error ? err.message : 'Nie udało się załadować listy pracowników.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadPeople();
  }, [loadPeople]);

  useEffect(() => {
    if (!showAddModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !adding) {
        setShowAddModal(false);
        setAddError(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showAddModal, adding]);

  async function handleAddEmployee(e: React.FormEvent) {
    e.preventDefault();
    setAddError(null);
    if (newEmp.fullName.trim().length < 2) {
      setAddError('Imię i nazwisko musi mieć minimum 2 znaki.');
      return;
    }
    if (newEmp.jobTitle.trim().length < 2) {
      setAddError('Stanowisko musi mieć minimum 2 znaki.');
      return;
    }
    setAdding(true);
    try {
      await apiRequest('/api/people', {
        method: 'POST',
        body: JSON.stringify({
          fullName: newEmp.fullName.trim(),
          email: newEmp.email.trim(),
          department: newEmp.department,
          jobTitle: newEmp.jobTitle.trim(),
          status: newEmp.status,
        }),
      });
      setShowAddModal(false);
      setNewEmp({
        fullName: '',
        email: '',
        department: 'Engineering',
        jobTitle: '',
        status: 'ACTIVE',
      });
      setToast({ type: 'success', text: 'Dodano pracownika do katalogu offboardingu.' });
      await loadPeople();
      await onGlobalRefresh();
    } catch (err) {
      setAddError(err instanceof Error ? err.message : 'Nie udało się dodać pracownika.');
    } finally {
      setAdding(false);
    }
  }

  async function handleKillSwitch(emp: EmployeeItem) {
    setBusyId(emp.id);
    setToast(null);
    try {
      const res = await apiRequest<{
        revokedCount: number;
        reclaimedAnnualPln: number;
      }>(`/api/people/${emp.id}/offboard`, { method: 'POST' });
      setToast({
        type: 'success',
        text: `Kill-Switch wykonany dla ${emp.full_name}: odebrano ${res.revokedCount} licencji, odzyskano ${formatPln(res.reclaimedAnnualPln)}/rok i zapisano wpis w rejestrze audytowym.`,
      });
      await loadPeople();
      await onGlobalRefresh();
    } catch (err) {
      setToast({
        type: 'error',
        text: err instanceof Error ? err.message : 'Brak uprawnień do wykonania offboardingu.',
      });
    } finally {
      setBusyId(null);
    }
  }

  async function handleRevokeSingle(licenseId: string, vendorName: string) {
    setBusyId(licenseId);
    setToast(null);
    try {
      const res = await apiRequest<{
        ok: boolean;
        alreadyRevoked?: boolean;
        savedAnnualPln?: number;
      }>(`/api/people/licenses/${licenseId}/revoke`, { method: 'POST' });
      if (res.alreadyRevoked) {
        setToast({
          type: 'success',
          text: `Licencja (${vendorName}) była już wcześniej odebrana.`,
        });
      } else {
        setToast({
          type: 'success',
          text: `Odebrano licencję zombie (${vendorName}). Oszczędność roczna: ${formatPln(res.savedAnnualPln ?? 0)}.`,
        });
      }
      await loadPeople();
      await onGlobalRefresh();
    } catch (err) {
      setToast({
        type: 'error',
        text: err instanceof Error ? err.message : 'Nie udało się odebrać licencji.',
      });
    } finally {
      setBusyId(null);
    }
  }

  if (!data && loadError) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-center">
        <AlertTriangle className="mx-auto h-7 w-7 text-red-600" />
        <h2 className="mt-2 text-base font-bold text-red-900">
          Nie udało się pobrać danych offboardingu
        </h2>
        <p className="mt-1 text-xs text-red-700">{loadError}</p>
        <button
          type="button"
          onClick={() => void loadPeople()}
          className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-[#0B4F4A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0F766E]"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Spróbuj ponownie
        </button>
      </div>
    );
  }

  if (loading && !data) {
    return <div className="h-64 animate-pulse rounded-xl border border-[#D9E2EC] bg-white" />;
  }

  if (!data) return null;

  return (
    <div className="space-y-6">
      {/* Summary Strip */}
      <div className="grid divide-y divide-[#D9E2EC] overflow-hidden rounded-xl border border-[#D9E2EC] bg-white sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        <div className="p-5">
          <div className="text-xs font-medium text-[#475569]">
            Byli / odchodzący z aktywnym dostępem
          </div>
          <div className="font-num mt-1 text-2xl font-bold text-[#C2410C]">
            {data.summary.offboardingOrLeftWithAccess} os.
          </div>
          <div className="mt-1 text-xs text-[#64748B]">Wymaga natychmiastowego odcięcia (NIS2 / RODO)</div>
        </div>
        <div className="p-5">
          <div className="text-xs font-medium text-[#475569]">Koszt licencji zombie do odzyskania</div>
          <div className="font-num mt-1 text-2xl font-bold text-[#0F172A]">
            {formatPln(data.summary.totalZombieAnnualPln)} / rok
          </div>
          <div className="mt-1 text-xs text-[#64748B]">
            ({formatPln(data.summary.totalZombieMonthlyPln)} miesięcznie)
          </div>
        </div>
        <div className="p-5">
          <div className="text-xs font-medium text-[#475569]">Już odzyskane przez Kill-Switch</div>
          <div className="font-num mt-1 text-2xl font-bold text-[#15803D]">
            {formatPln(data.summary.totalReclaimedAnnualPln)} / rok
          </div>
          <div className="mt-1 text-xs text-[#64748B]">Zarejestrowane w Audit Logu</div>
        </div>
      </div>

      {/* Action bar & RBAC info */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="text-xs text-[#475569]">
          {!canOffboard &&
            (userRole === 'FINANCE'
              ? 'Rola Księgowość umożliwia odbieranie pojedynczych licencji zombie. Pełny Kill-Switch i dodawanie osób wymaga roli ADMIN lub IT_SECURITY.'
              : 'Tryb tylko do odczytu (VIEWER) — akcje offboardingu i odbierania licencji są wyłączone.')}
        </div>
        {canOffboard && (
          <button
            type="button"
            onClick={() => {
              setAddError(null);
              setShowAddModal(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B4F4A] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0F766E]"
          >
            <UserPlus className="h-3.5 w-3.5" />
            Dodaj pracownika
          </button>
        )}
      </div>

      {toast && (
        <div
          className={`flex items-center justify-between rounded-lg border px-4 py-3 text-xs font-medium ${
            toast.type === 'error'
              ? 'border-red-200 bg-red-50 text-red-700'
              : 'border-emerald-200 bg-emerald-50 text-[#15803D]'
          }`}
        >
          <span>{toast.text}</span>
          <button type="button" onClick={() => setToast(null)} aria-label="Zamknij komunikat">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Employee Cards */}
      {data.employees.length === 0 ? (
        <div className="rounded-xl border border-[#D9E2EC] bg-white p-10 text-center">
          <UserX className="mx-auto h-8 w-8 text-[#94A3B8]" />
          <h3 className="mt-3 text-base font-bold text-[#0F172A]">
            Brak pracowników w katalogu offboardingu
          </h3>
          <p className="mx-auto mt-1 max-w-md text-xs text-[#64748B]">
            Dodaj członków zespołu i współpracowników B2B, aby monitorować przypisane licencje SaaS
            oraz wykrywać uśpione konta zombie po odejściu z firmy.
          </p>
          {canOffboard && (
            <button
              type="button"
              onClick={() => {
                setAddError(null);
                setShowAddModal(true);
              }}
              className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-[#0B4F4A] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0F766E]"
            >
              <UserPlus className="h-3.5 w-3.5" />
              Dodaj pierwszego pracownika
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {data.employees.map((emp) => {
            const isRisk = emp.status !== 'ACTIVE' && emp.activeLicenseCount > 0;
            const initials = emp.full_name
              .trim()
              .split(/\s+/)
              .filter(Boolean)
              .map((p) => p[0])
              .join('')
              .slice(0, 2)
              .toUpperCase();
            return (
              <div
                key={emp.id}
                className={`overflow-hidden rounded-xl border bg-white ${
                  isRisk ? 'border-[#C2410C]/60' : 'border-[#D9E2EC]'
                }`}
              >
                <div
                  className={`flex flex-wrap items-center justify-between gap-3 border-b px-5 py-4 ${
                    isRisk ? 'border-orange-200 bg-orange-50/50' : 'border-[#EDF1F5] bg-[#F6F8FA]'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div
                      className={`flex h-9 w-9 items-center justify-center rounded-lg text-xs font-bold ${
                        isRisk ? 'bg-[#C2410C] text-white' : 'bg-[#0B3B38] text-white'
                      }`}
                    >
                      {initials || '??'}
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold text-[#0F172A]">{emp.full_name}</span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            emp.status === 'LEFT'
                              ? 'bg-red-100 text-red-700'
                              : emp.status === 'OFFBOARDING'
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-emerald-100 text-[#15803D]'
                          }`}
                        >
                          {emp.status === 'LEFT'
                            ? `Zwolniony / Zakończona współpraca (${formatDatePl(emp.offboarding_date)})`
                            : emp.status === 'OFFBOARDING'
                              ? `Offboarding (${formatDatePl(emp.offboarding_date)})`
                              : 'Aktywny'}
                        </span>
                      </div>
                      <div className="text-xs text-[#475569]">
                        {emp.job_title} · {emp.department} · {emp.email}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="text-right">
                      <div className="font-num text-sm font-bold text-[#0F172A]">
                        {formatPln(emp.monthlyCostPln)} / mc
                      </div>
                      <div className="text-[11px] text-[#64748B]">
                        {emp.activeLicenseCount} aktywnych przypisań
                      </div>
                    </div>

                    {emp.activeLicenseCount > 0 && canOffboard && (
                      <button
                        type="button"
                        disabled={busyId === emp.id}
                        onClick={() => handleKillSwitch(emp)}
                        className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold text-white disabled:opacity-60 ${
                          isRisk
                            ? 'bg-[#C2410C] hover:bg-orange-800'
                            : 'bg-[#0B3B38] hover:bg-[#0F766E]'
                        }`}
                      >
                        <PowerOff className="h-3.5 w-3.5" />
                        {busyId === emp.id
                          ? 'Odbieranie...'
                          : isRisk
                            ? 'Kill-Switch: odbierz wszystko'
                            : 'Zainicjuj offboarding'}
                      </button>
                    )}
                  </div>
                </div>

                {/* License pills list */}
                <div className="divide-y divide-[#EDF1F5] px-5">
                  {emp.licenses.map((lic) => {
                    const isZombie =
                      lic.status !== 'REVOKED' &&
                      (lic.status === 'INACTIVE_ZOMBIE' || emp.status !== 'ACTIVE');
                    return (
                      <div
                        key={lic.id}
                        className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs"
                      >
                        <div className="flex flex-wrap items-center gap-2.5">
                          {lic.status === 'REVOKED' ? (
                            <CheckCircle2 className="h-4 w-4 text-[#15803D]" />
                          ) : isZombie ? (
                            <ShieldAlert className="h-4 w-4 text-[#C2410C]" />
                          ) : (
                            <UserX className="h-4 w-4 text-[#94A3B8]" />
                          )}
                          <span
                            className={`font-semibold ${
                              lic.status === 'REVOKED'
                                ? 'text-[#64748B] line-through'
                                : 'text-[#0F172A]'
                            }`}
                          >
                            {lic.vendor_name}
                          </span>
                          <span className="text-[#64748B]">
                            Ostatnie logowanie: {formatDatePl(lic.last_active_at)}
                          </span>
                          {isZombie && (
                            <span className="rounded bg-orange-100 px-1.5 py-0.5 text-[10px] font-bold text-[#C2410C]">
                              Licencja zombie
                            </span>
                          )}
                          {lic.status === 'REVOKED' && (
                            <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-[#15803D]">
                              Odebrano
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-3">
                          <span className="font-num font-semibold text-[#0F172A]">
                            {formatPln(lic.seat_cost_pln)}/mc
                          </span>
                          {lic.status !== 'REVOKED' && canRevokeSeat && (
                            <button
                              type="button"
                              disabled={busyId === lic.id}
                              onClick={() => handleRevokeSingle(lic.id, lic.vendor_name)}
                              className="inline-flex items-center gap-1 rounded border border-[#D9E2EC] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#C2410C] hover:bg-orange-50 disabled:opacity-60"
                            >
                              <RotateCcw className="h-3 w-3" />
                              Odbierz seat
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                  {emp.licenses.length === 0 && (
                    <div className="py-3 text-xs text-[#64748B]">Brak przypisanych licencji SaaS.</div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add Employee Modal */}
      {showAddModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-emp-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget && !adding) {
              setShowAddModal(false);
              setAddError(null);
            }
          }}
        >
          <div className="w-full max-w-md overflow-hidden rounded-xl border border-[#D9E2EC] bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#D9E2EC] bg-[#F6F8FA] px-5 py-4">
              <h3 id="add-emp-modal-title" className="text-base font-bold text-[#0F172A]">
                Dodaj pracownika / B2B
              </h3>
              <button
                type="button"
                disabled={adding}
                onClick={() => {
                  setShowAddModal(false);
                  setAddError(null);
                }}
                className="rounded p-1 text-[#475569] hover:bg-[#EDF1F5]"
                aria-label="Zamknij formularz"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleAddEmployee} className="space-y-3.5 p-5 text-sm">
              {addError && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                  {addError}
                </div>
              )}

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#334155]">
                  Imię i nazwisko
                </label>
                <input
                  required
                  minLength={2}
                  maxLength={100}
                  value={newEmp.fullName}
                  onChange={(e) => setNewEmp({ ...newEmp, fullName: e.target.value })}
                  placeholder="np. Piotr Wiśniewski"
                  className="w-full rounded-lg border border-[#D9E2EC] px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#334155]">
                  Firmowy e-mail
                </label>
                <input
                  type="email"
                  required
                  value={newEmp.email}
                  onChange={(e) => setNewEmp({ ...newEmp, email: e.target.value })}
                  placeholder="piotr@firma.pl"
                  className="w-full rounded-lg border border-[#D9E2EC] px-3 py-2 text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#334155]">Dział</label>
                  <select
                    value={newEmp.department}
                    onChange={(e) => setNewEmp({ ...newEmp, department: e.target.value })}
                    className="w-full rounded-lg border border-[#D9E2EC] bg-white px-3 py-2 text-sm"
                  >
                    {DEPARTMENTS.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#334155]">Status</label>
                  <select
                    value={newEmp.status}
                    onChange={(e) =>
                      setNewEmp({
                        ...newEmp,
                        status: e.target.value as 'ACTIVE' | 'OFFBOARDING' | 'LEFT',
                      })
                    }
                    className="w-full rounded-lg border border-[#D9E2EC] bg-white px-3 py-2 text-sm"
                  >
                    <option value="ACTIVE">Aktywny</option>
                    <option value="OFFBOARDING">Offboarding</option>
                    <option value="LEFT">Zakończona współpraca</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#334155]">Stanowisko</label>
                <input
                  required
                  minLength={2}
                  maxLength={80}
                  value={newEmp.jobTitle}
                  onChange={(e) => setNewEmp({ ...newEmp, jobTitle: e.target.value })}
                  placeholder="np. Senior Frontend Developer"
                  className="w-full rounded-lg border border-[#D9E2EC] px-3 py-2 text-sm"
                />
              </div>

              <div className="flex justify-end gap-2 border-t border-[#EDF1F5] pt-4">
                <button
                  type="button"
                  disabled={adding}
                  onClick={() => {
                    setShowAddModal(false);
                    setAddError(null);
                  }}
                  className="rounded-lg border border-[#D9E2EC] px-4 py-2 text-xs font-semibold text-[#334155]"
                >
                  Anuluj
                </button>
                <button
                  type="submit"
                  disabled={adding}
                  className="rounded-lg bg-[#0B4F4A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0F766E] disabled:opacity-60"
                >
                  {adding ? 'Dodawanie...' : 'Dodaj pracownika'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
