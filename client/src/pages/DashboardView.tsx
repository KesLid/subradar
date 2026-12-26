import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from 'recharts';
import {
  AlertTriangle,
  TrendingDown,
  CalendarClock,
  ShieldAlert,
  Layers,
  CheckCircle2,
  RefreshCw,
  FileSpreadsheet,
  Plus,
} from 'lucide-react';
import { formatPln } from '../lib/api';
import type { AppTab, DashboardSummary } from '../types';

interface DashboardViewProps {
  data: DashboardSummary | null;
  loading: boolean;
  error?: string | null;
  onRetry?: () => Promise<void>;
  onNavigate: (tab: AppTab) => void;
}

export function DashboardView({
  data,
  loading,
  error,
  onRetry,
  onNavigate,
}: DashboardViewProps) {
  if (!data && error) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-center">
        <AlertTriangle className="mx-auto h-7 w-7 text-red-600" />
        <h2 className="mt-2 text-base font-bold text-red-900">
          Nie udało się załadować pulpitu CFO
        </h2>
        <p className="mt-1 text-xs text-red-700">{error}</p>
        {onRetry && (
          <button
            type="button"
            onClick={() => void onRetry()}
            className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-[#0B4F4A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0F766E]"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Spróbuj ponownie
          </button>
        )}
      </div>
    );
  }

  if (!data && loading) {
    return (
      <div className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 animate-pulse rounded-xl border border-[#D9E2EC] bg-white" />
          ))}
        </div>
        <div className="h-80 animate-pulse rounded-xl border border-[#D9E2EC] bg-white" />
      </div>
    );
  }

  if (!data) {
    return null;
  }

  const { kpis, history, byDepartment, byCurrency, overlaps, alerts } = data;
  const maxDeptPln = Math.max(1, ...byDepartment.map((d) => d.monthlyPln));
  const isEmptyWorkspace = kpis.activeSubscriptionsCount === 0;

  return (
    <div className="space-y-6">
      {error && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
          <span>{error}</span>
          {onRetry && (
            <button
              type="button"
              onClick={() => void onRetry()}
              className="inline-flex items-center gap-1 rounded border border-red-300 bg-white px-2.5 py-1 text-xs font-semibold text-red-700 hover:bg-red-100"
            >
              <RefreshCw className="h-3 w-3" />
              Odśwież
            </button>
          )}
        </div>
      )}

      {isEmptyWorkspace && (
        <section className="flex flex-col justify-between gap-4 rounded-xl border border-[#0B4F4A]/30 bg-teal-50/60 p-5 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-base font-bold text-[#0B3B38]">
              Twoje środowisko SubRadar jest gotowe do pierwszego audytu
            </h2>
            <p className="mt-1 text-xs text-[#334155]">
              Wgraj wyciąg CSV z banku (mBank, ING, PKO BP, Revolut), aby automatycznie wykryć
              Shadow IT i spready FX, albo dodaj pierwszą umowę SaaS ręcznie.
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap gap-2">
            <button
              type="button"
              onClick={() => onNavigate('import')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B4F4A] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0F766E]"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              Wgraj wyciąg CSV
            </button>
            <button
              type="button"
              onClick={() => onNavigate('subscriptions')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#D9E2EC] bg-white px-3.5 py-2 text-xs font-semibold text-[#0F172A] hover:bg-[#F6F8FA]"
            >
              <Plus className="h-3.5 w-3.5" />
              Dodaj subskrypcję
            </button>
          </div>
        </section>
      )}

      {/* KPI Ledger Strip */}
      <section className="grid divide-y divide-[#D9E2EC] overflow-hidden rounded-xl border border-[#D9E2EC] bg-white sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:grid-cols-4">
        <div className="p-5">
          <div className="text-xs font-medium text-[#475569]">Miesięczny koszt SaaS</div>
          <div className="font-num mt-1.5 text-2xl font-bold text-[#0F172A]">
            {formatPln(kpis.monthlySpendPln)}
          </div>
          <div className="mt-2 flex items-center justify-between text-xs text-[#475569]">
            <span>Rocznie: {formatPln(kpis.annualRunRatePln)}</span>
            <span className="font-num font-medium text-[#0F172A]">
              {formatPln(kpis.spendPerEmployeePln)}/os.
            </span>
          </div>
        </div>

        <div className="p-5">
          <div className="flex items-center justify-between text-xs font-medium text-[#475569]">
            <span>Potencjał oszczędności / rok</span>
            <TrendingDown className="h-4 w-4 text-[#15803D]" />
          </div>
          <div className="font-num mt-1.5 text-2xl font-bold text-[#15803D]">
            {formatPln(kpis.totalSavingsOpportunityAnnualPln)}
          </div>
          <div className="mt-2 text-xs text-[#475569]">
            Licencje, rabaty i spread FX kart PLN
          </div>
        </div>

        <div className="p-5">
          <div className="flex items-center justify-between text-xs font-medium text-[#475569]">
            <span>Pułapki auto-odnowień (&lt;60 dni)</span>
            <CalendarClock className="h-4 w-4 text-[#C2410C]" />
          </div>
          <div className="font-num mt-1.5 text-2xl font-bold text-[#C2410C]">
            {kpis.upcomingTrapsCount} umów
          </div>
          <div className="mt-2 flex items-center justify-between text-xs">
            <span className="text-[#475569]">Shadow IT: {kpis.shadowItCount}</span>
            <button
              type="button"
              onClick={() => onNavigate('renewals')}
              className="font-semibold text-[#0B4F4A] hover:underline"
            >
              Otwórz tarczę
            </button>
          </div>
        </div>

        <div className="p-5">
          <div className="flex items-center justify-between text-xs font-medium text-[#475569]">
            <span>Odzyskane oszczędności</span>
            <CheckCircle2 className="h-4 w-4 text-[#0B4F4A]" />
          </div>
          <div className="font-num mt-1.5 text-2xl font-bold text-[#0B4F4A]">
            {formatPln(kpis.reclaimedAnnualPln)} / rok
          </div>
          <div className="mt-2 flex items-center justify-between text-xs">
            <span className="text-[#475569]">Licencje zombie: {kpis.zombieSeatsCount}</span>
            <button
              type="button"
              onClick={() => onNavigate('people')}
              className="font-semibold text-[#C2410C] hover:underline"
            >
              Odbierz teraz
            </button>
          </div>
        </div>
      </section>

      {/* Main Analytics Grid */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* 12-month Spend Trajectory */}
        <section className="rounded-xl border border-[#D9E2EC] bg-white p-5 lg:col-span-8">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-[#0F172A]">
                Dynamika wydatków SaaS i odzyskany budżet (12 mies.)
              </h2>
              <p className="text-xs text-[#475569]">
                Wartości miesięczne w PLN przeliczone po średnim kursie NBP
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs">
              <span className="flex items-center gap-1.5 text-[#334155]">
                <span className="h-2.5 w-2.5 rounded-full bg-[#0B4F4A]" />
                Koszt całkowity
              </span>
              <span className="flex items-center gap-1.5 text-[#334155]">
                <span className="h-2.5 w-2.5 rounded-full bg-[#C2410C]" />
                Shadow IT
              </span>
              <span className="flex items-center gap-1.5 text-[#334155]">
                <span className="h-2.5 w-2.5 rounded-full bg-[#15803D]" />
                Odzyskane
              </span>
            </div>
          </div>

          {history.length > 0 ? (
            <div className="h-64 w-full min-w-0">
              <ResponsiveContainer width="100%" height={256} minWidth={0}>
                <AreaChart data={history} margin={{ top: 6, right: 8, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="spendFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#0B4F4A" stopOpacity={0.22} />
                      <stop offset="95%" stopColor="#0B4F4A" stopOpacity={0.01} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis
                    dataKey="month_key"
                    tick={{ fontSize: 11, fill: '#64748B' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tickFormatter={(v) => `${Math.round(Number(v) / 1000)}k`}
                    tick={{ fontSize: 11, fill: '#64748B' }}
                    axisLine={false}
                    tickLine={false}
                    width={44}
                  />
                  <Tooltip
                    formatter={(value: number | string, name: string) => {
                      const labels: Record<string, string> = {
                        total_pln: 'Koszt całkowity',
                        shadow_it_pln: 'Shadow IT',
                        reclaimed_pln: 'Odzyskane',
                      };
                      return [formatPln(Number(value)), labels[name] ?? name];
                    }}
                    contentStyle={{
                      borderRadius: '8px',
                      border: '1px solid #D9E2EC',
                      fontSize: '12px',
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="total_pln"
                    stroke="#0B4F4A"
                    strokeWidth={2.2}
                    fill="url(#spendFill)"
                  />
                  <Area
                    type="monotone"
                    dataKey="shadow_it_pln"
                    stroke="#C2410C"
                    strokeWidth={1.8}
                    fill="none"
                  />
                  <Area
                    type="monotone"
                    dataKey="reclaimed_pln"
                    stroke="#15803D"
                    strokeWidth={1.8}
                    fill="none"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="flex h-64 flex-col items-center justify-center rounded-lg border border-dashed border-[#D9E2EC] bg-[#F6F8FA] px-6 text-center">
              <div className="text-sm font-semibold text-[#0F172A]">
                Brak jeszcze historii miesięcznej
              </div>
              <p className="mt-1 max-w-md text-xs text-[#64748B]">
                Wykres trendu 12-miesięcznego uzupełni się automatycznie wraz z kolejnymi okresami
                rozliczeniowymi i importami wyciągów bankowych.
              </p>
            </div>
          )}
        </section>

        {/* Savings Breakdown */}
        <section className="flex flex-col justify-between rounded-xl border border-[#D9E2EC] bg-white p-5 lg:col-span-4">
          <div>
            <h2 className="text-base font-bold text-[#0F172A]">Struktura wycieku budżetu</h2>
            <p className="text-xs text-[#475569]">Gdzie firma traci pieniądze w skali 12 miesięcy</p>

            <div className="mt-5 space-y-4">
              <div>
                <div className="flex justify-between text-xs">
                  <span className="font-medium text-[#334155]">Nieużywane licencje (seats)</span>
                  <span className="font-num font-bold text-[#0F172A]">
                    {formatPln(kpis.savingsBreakdown.unusedSeatsAnnualPln)}
                  </span>
                </div>
                <div className="mt-1.5 h-2 rounded-full bg-[#EDF1F5]">
                  <div
                    className="h-2 rounded-full bg-[#C2410C]"
                    style={{
                      width: `${Math.min(
                        100,
                        Math.round(
                          (kpis.savingsBreakdown.unusedSeatsAnnualPln /
                            Math.max(1, kpis.totalSavingsOpportunityAnnualPln)) *
                            100
                        )
                      )}%`,
                    }}
                  />
                </div>
              </div>

              <div>
                <div className="flex justify-between text-xs">
                  <span className="font-medium text-[#334155]">Rabaty przy negocjacji umów</span>
                  <span className="font-num font-bold text-[#0F172A]">
                    {formatPln(kpis.savingsBreakdown.negotiationAnnualPln)}
                  </span>
                </div>
                <div className="mt-1.5 h-2 rounded-full bg-[#EDF1F5]">
                  <div
                    className="h-2 rounded-full bg-[#0B4F4A]"
                    style={{
                      width: `${Math.min(
                        100,
                        Math.round(
                          (kpis.savingsBreakdown.negotiationAnnualPln /
                            Math.max(1, kpis.totalSavingsOpportunityAnnualPln)) *
                            100
                        )
                      )}%`,
                    }}
                  />
                </div>
              </div>

              <div>
                <div className="flex justify-between text-xs">
                  <span className="font-medium text-[#334155]">Ukryty spread FX kart PLN</span>
                  <span className="font-num font-bold text-[#C2410C]">
                    {formatPln(kpis.savingsBreakdown.fxSpreadAnnualPln)}
                  </span>
                </div>
                <div className="mt-1.5 h-2 rounded-full bg-[#EDF1F5]">
                  <div
                    className="h-2 rounded-full bg-amber-500"
                    style={{
                      width: `${Math.min(
                        100,
                        Math.round(
                          (kpis.savingsBreakdown.fxSpreadAnnualPln /
                            Math.max(1, kpis.totalSavingsOpportunityAnnualPln)) *
                            100
                        )
                      )}%`,
                    }}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Currency Exposure strip */}
          <div className="mt-6 border-t border-[#EDF1F5] pt-4">
            <div className="mb-2 text-xs font-semibold text-[#334155]">Ekspozycja walutowa / mc</div>
            {byCurrency.length > 0 ? (
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {byCurrency.map((c) => (
                  <div key={c.currency} className="rounded-lg bg-[#F6F8FA] p-2.5">
                    <div className="text-[11px] font-semibold text-[#475569]">
                      {c.currency} ({c.count})
                    </div>
                    <div className="font-num mt-0.5 text-xs font-bold text-[#0F172A]">
                      {formatPln(c.monthlyPln)}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="rounded-lg bg-[#F6F8FA] px-3 py-2.5 text-xs text-[#64748B]">
                Brak aktywnych subskrypcji w walutach.
              </div>
            )}
          </div>
        </section>
      </div>

      {/* Action Feed + Department & Overlaps */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Priority Alerts */}
        <section className="rounded-xl border border-[#D9E2EC] bg-white lg:col-span-7">
          <div className="flex items-center justify-between border-b border-[#D9E2EC] px-5 py-4">
            <div className="flex items-center gap-2">
              <ShieldAlert className="h-4.5 w-4.5 text-[#C2410C]" />
              <h2 className="text-base font-bold text-[#0F172A]">Priorytetowe akcje do podjęcia</h2>
            </div>
            <span className="font-num text-xs font-semibold text-[#475569]">
              {alerts.length} sygnałów
            </span>
          </div>

          {alerts.length > 0 ? (
            <div className="divide-y divide-[#EDF1F5]">
              {alerts.map((al) => (
                <div
                  key={al.id}
                  className="flex flex-col justify-between gap-3 px-5 py-3.5 hover:bg-[#F6F8FA] sm:flex-row sm:items-center"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span
                        className={`inline-block h-2 w-2 shrink-0 rounded-full ${
                          al.severity === 'CRITICAL'
                            ? 'bg-[#C2410C]'
                            : al.severity === 'HIGH'
                              ? 'bg-amber-500'
                              : 'bg-[#0B4F4A]'
                        }`}
                      />
                      <span className="truncate text-sm font-semibold text-[#0F172A]">
                        {al.title}
                      </span>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-[#475569]">{al.detail}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-3">
                    <div className="text-right">
                      <div className="font-num text-xs font-bold text-[#0F172A]">
                        {formatPln(al.impactPlnAnnual)}
                      </div>
                      <div className="text-[10px] text-[#64748B]">wpływ / rok</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onNavigate(al.targetTab as AppTab)}
                      className="rounded-md border border-[#D9E2EC] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#0B4F4A] hover:bg-[#EDF1F5]"
                    >
                      Rozwiąż
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="px-5 py-10 text-center text-xs text-[#64748B]">
              {isEmptyWorkspace
                ? 'Dodaj pierwsze subskrypcje lub zaimportuj wyciąg CSV, aby SubRadar wykrył pułapki odnowień, Shadow IT i braki faktur.'
                : 'Brak pilnych alertów — wszystkie wykryte obszary są pod kontrolą.'}
            </div>
          )}
        </section>

        {/* Department Breakdown & Overlapping Stacks */}
        <div className="space-y-6 lg:col-span-5">
          <section className="rounded-xl border border-[#D9E2EC] bg-white p-5">
            <h2 className="text-base font-bold text-[#0F172A]">Wydatki wg działów / mc</h2>
            {byDepartment.length > 0 ? (
              <div className="mt-4 space-y-3">
                {byDepartment.map((d) => (
                  <div key={d.department}>
                    <div className="flex justify-between text-xs">
                      <span className="font-medium text-[#0F172A]">
                        {d.department}{' '}
                        <span className="text-[#64748B]">({d.toolsCount} narz.)</span>
                      </span>
                      <span className="font-num font-semibold text-[#0F172A]">
                        {formatPln(d.monthlyPln)}
                      </span>
                    </div>
                    <div className="mt-1 h-1.5 rounded-full bg-[#EDF1F5]">
                      <div
                        className="h-1.5 rounded-full bg-[#0B4F4A]"
                        style={{ width: `${Math.round((d.monthlyPln / maxDeptPln) * 100)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="mt-4 text-xs text-[#64748B]">
                Brak przypisanych wydatków według działów.
              </p>
            )}
          </section>

          {overlaps.length > 0 && (
            <section className="rounded-xl border border-[#D9E2EC] bg-white p-5">
              <div className="flex items-center gap-2">
                <Layers className="h-4 w-4 text-[#C2410C]" />
                <h2 className="text-base font-bold text-[#0F172A]">Dublujące się kategorie</h2>
              </div>
              <div className="mt-3 space-y-2.5">
                {overlaps.map((ov) => (
                  <div
                    key={ov.category}
                    className="rounded-lg border border-amber-200/80 bg-amber-50/60 p-3"
                  >
                    <div className="flex items-center justify-between text-xs font-semibold text-[#0F172A]">
                      <span className="flex items-center gap-1.5">
                        <AlertTriangle className="h-3.5 w-3.5 text-[#C2410C]" />
                        {ov.category}
                      </span>
                      <span className="font-num text-[#15803D]">
                        +{formatPln(ov.estimatedConsolidationAnnualPln)}/rok
                      </span>
                    </div>
                    <div className="mt-1 text-xs text-[#475569]">{ov.vendors.join(' · ')}</div>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
