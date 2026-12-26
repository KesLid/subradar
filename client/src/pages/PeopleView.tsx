import { useEffect, useState } from 'react';
import { UserX, ShieldAlert, CheckCircle2, PowerOff, RotateCcw } from 'lucide-react';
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

export function PeopleView({ userRole, onGlobalRefresh }: PeopleViewProps) {
  const [data, setData] = useState<PeopleResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const canOffboard = userRole === 'ADMIN' || userRole === 'IT_SECURITY';
  const canRevokeSeat = userRole === 'ADMIN' || userRole === 'IT_SECURITY' || userRole === 'FINANCE';

  async function loadPeople() {
    setLoading(true);
    try {
      const res = await apiRequest<PeopleResponse>('/api/people');
      setData(res);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadPeople();
  }, []);

  async function handleKillSwitch(emp: EmployeeItem) {
    setBusyId(emp.id);
    setToast(null);
    try {
      const res = await apiRequest<{
        revokedCount: number;
        reclaimedAnnualPln: number;
      }>(`/api/people/${emp.id}/offboard`, { method: 'POST' });
      setToast(
        `Kill-Switch wykonany dla ${emp.full_name}: odebrano ${res.revokedCount} licencji, odzyskano ${formatPln(res.reclaimedAnnualPln)}/rok i zapisano wpis w rejestrze audytowym.`
      );
      await loadPeople();
      await onGlobalRefresh();
    } catch (err) {
      setToast(err instanceof Error ? err.message : 'Brak uprawnień do wykonania offboardingu.');
    } finally {
      setBusyId(null);
    }
  }

  async function handleRevokeSingle(licenseId: string, vendorName: string) {
    setBusyId(licenseId);
    setToast(null);
    try {
      const res = await apiRequest<{ savedAnnualPln: number }>(
        `/api/people/licenses/${licenseId}/revoke`,
        { method: 'POST' }
      );
      setToast(
        `Odebrano licencję zombie (${vendorName}). Oszczędność roczna: ${formatPln(res.savedAnnualPln)}.`
      );
      await loadPeople();
      await onGlobalRefresh();
    } catch (err) {
      setToast(err instanceof Error ? err.message : 'Nie udało się odebrać licencji.');
    } finally {
      setBusyId(null);
    }
  }

  if (loading || !data) {
    return <div className="h-64 animate-pulse rounded-xl border border-[#D9E2EC] bg-white" />;
  }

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

      {toast && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-[#15803D]">
          {toast}
        </div>
      )}

      {/* Employee Cards */}
      <div className="space-y-4">
        {data.employees.map((emp) => {
          const isRisk = emp.status !== 'ACTIVE' && emp.activeLicenseCount > 0;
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
                    {emp.full_name
                      .split(' ')
                      .map((p) => p[0])
                      .join('')
                      .slice(0, 2)}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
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
                      <div className="flex items-center gap-2.5">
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
    </div>
  );
}
