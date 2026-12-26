import { useState } from 'react';
import {
  Search,
  Plus,
  X,
  AlertTriangle,
  CheckCircle2,
  Trash2,
  ShieldAlert,
} from 'lucide-react';
import {
  apiRequest,
  formatDatePl,
  formatOriginalCurrency,
  formatPln,
} from '../lib/api';
import type { SubscriptionItem, UserRole } from '../types';

interface SubscriptionsViewProps {
  subscriptions: SubscriptionItem[];
  userRole: UserRole;
  onRefresh: () => Promise<void>;
}

const DEPARTMENTS = [
  'Engineering',
  'Design',
  'Sales',
  'Marketing',
  'Operations',
  'Security',
  'Finance',
];

const CATEGORIES = [
  'Chmura i Infrastruktura',
  'DevOps i Kod',
  'AI i LLM',
  'Projektowanie i UX',
  'CRM i Sprzedaż',
  'Komunikacja i Biuro',
  'Monitoring i Security',
  'Zarządzanie Projektami',
  'Zarządzanie Wiedzą',
  'Finanse i Księgowość',
  'Marketing i Analityka',
];

export function SubscriptionsView({
  subscriptions,
  userRole,
  onRefresh,
}: SubscriptionsViewProps) {
  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('');
  const [shadowOnly, setShadowOnly] = useState(false);
  const [selected, setSelected] = useState<SubscriptionItem | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const canWrite = userRole !== 'VIEWER';
  const canDelete = userRole === 'ADMIN' || userRole === 'FINANCE';

  // New subscription form state
  const [newForm, setNewForm] = useState({
    vendorName: '',
    category: 'AI i LLM',
    department: 'Engineering',
    ownerName: '',
    ownerEmail: '',
    billingCycle: 'ANNUAL' as 'MONTHLY' | 'QUARTERLY' | 'ANNUAL',
    amountOriginal: 2400,
    currency: 'USD' as 'PLN' | 'USD' | 'EUR' | 'GBP',
    seatsPurchased: 15,
    seatsActive: 12,
    renewalDate: new Date(Date.now() + 50 * 86400000).toISOString().slice(0, 10),
    noticePeriodDays: 30,
    autoRenew: true,
    isShadowIt: false,
    paymentMethod: 'Karta firmowa PLN (spread FX)',
    vendorCountry: 'USA',
    vatScheme: 'IMPORT_USLUG_NON_UE' as 'KSEF_PL_23' | 'IMPORT_USLUG_UE' | 'IMPORT_USLUG_NON_UE',
    contractNotes: '',
  });

  const filtered = subscriptions.filter((s) => {
    if (
      search &&
      !`${s.vendor_name} ${s.category} ${s.owner_name} ${s.department}`
        .toLowerCase()
        .includes(search.toLowerCase())
    ) {
      return false;
    }
    if (deptFilter && s.department !== deptFilter) return false;
    if (shadowOnly && !s.is_shadow_it) return false;
    return true;
  });

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    try {
      await apiRequest('/api/subscriptions', {
        method: 'POST',
        body: JSON.stringify(newForm),
      });
      setShowAddModal(false);
      setNewForm((prev) => ({ ...prev, vendorName: '', contractNotes: '' }));
      setFeedback('Dodano nową subskrypcję do rejestru i przeliczono budżet.');
      await onRefresh();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Błąd zapisu.');
    } finally {
      setSaving(false);
    }
  }

  async function handleQuickPatch(id: string, patch: Record<string, unknown>, msg: string) {
    setSaving(true);
    setFeedback(null);
    try {
      const res = await apiRequest<{ subscription: SubscriptionItem }>(`/api/subscriptions/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(patch),
      });
      setSelected(res.subscription);
      setFeedback(msg);
      await onRefresh();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Nie udało się zapisać zmian.');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    setSaving(true);
    try {
      await apiRequest(`/api/subscriptions/${id}`, { method: 'DELETE' });
      setSelected(null);
      setFeedback('Usunięto subskrypcję z rejestru.');
      await onRefresh();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Brak uprawnień do usunięcia.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#D9E2EC] bg-white p-4">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-[#94A3B8]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Szukaj dostawcy, działu, właściciela..."
              className="w-64 rounded-lg border border-[#D9E2EC] py-2 pr-3 pl-9 text-sm focus:border-[#0B4F4A] focus:outline-none"
            />
          </div>

          <select
            value={deptFilter}
            onChange={(e) => setDeptFilter(e.target.value)}
            className="rounded-lg border border-[#D9E2EC] bg-white px-3 py-2 text-sm text-[#0F172A] focus:border-[#0B4F4A] focus:outline-none"
            aria-label="Filtruj po dziale"
          >
            <option value="">Wszystkie działy</option>
            {DEPARTMENTS.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setShadowOnly((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold ${
              shadowOnly
                ? 'border-[#C2410C] bg-orange-50 text-[#C2410C]'
                : 'border-[#D9E2EC] bg-white text-[#475569] hover:bg-[#F6F8FA]'
            }`}
          >
            <ShieldAlert className="h-3.5 w-3.5" />
            Tylko Shadow IT
          </button>
        </div>

        {canWrite && (
          <button
            type="button"
            onClick={() => setShowAddModal(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B4F4A] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0F766E]"
          >
            <Plus className="h-4 w-4" />
            Dodaj subskrypcję
          </button>
        )}
      </div>

      {feedback && (
        <div className="flex items-center justify-between rounded-lg border border-teal-200 bg-teal-50 px-4 py-2.5 text-xs font-medium text-[#0B4F4A]">
          <span>{feedback}</span>
          <button type="button" onClick={() => setFeedback(null)}>
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Ledger Table */}
      <div className="overflow-hidden rounded-xl border border-[#D9E2EC] bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-[#D9E2EC] bg-[#F6F8FA] text-xs font-semibold text-[#475569]">
                <th className="px-4 py-3">Dostawca i kategoria</th>
                <th className="px-4 py-3">Dział / Właściciel</th>
                <th className="px-4 py-3 text-right">Koszt / mc (PLN)</th>
                <th className="px-4 py-3">Wykorzystanie licencji</th>
                <th className="px-4 py-3">Termin wypowiedzenia</th>
                <th className="px-4 py-3">Status / Faktura</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EDF1F5]">
              {filtered.map((sub) => (
                <tr
                  key={sub.id}
                  onClick={() => setSelected(sub)}
                  className="cursor-pointer transition-colors hover:bg-[#F6F8FA]"
                >
                  <td className="px-4 py-3.5">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-[#0F172A]">{sub.vendor_name}</span>
                      {sub.is_shadow_it && (
                        <span className="rounded bg-orange-100 px-1.5 py-0.5 text-[10px] font-bold text-[#C2410C]">
                          Shadow IT
                        </span>
                      )}
                    </div>
                    <div className="mt-0.5 text-xs text-[#64748B]">{sub.category}</div>
                  </td>

                  <td className="px-4 py-3.5">
                    <div className="text-xs font-semibold text-[#0F172A]">{sub.department}</div>
                    <div className="text-xs text-[#64748B]">{sub.owner_name}</div>
                  </td>

                  <td className="px-4 py-3.5 text-right">
                    <div className="font-num font-bold text-[#0F172A]">
                      {formatPln(sub.amount_pln_monthly)}
                    </div>
                    <div className="font-num text-[11px] text-[#64748B]">
                      {formatOriginalCurrency(sub.amount_original, sub.currency)} /{' '}
                      {sub.billing_cycle === 'ANNUAL'
                        ? 'rok'
                        : sub.billing_cycle === 'QUARTERLY'
                          ? 'kw.'
                          : 'mc'}
                    </div>
                  </td>

                  <td className="px-4 py-3.5">
                    <div className="flex items-center gap-2">
                      <div className="h-1.5 w-20 rounded-full bg-[#EDF1F5]">
                        <div
                          className={`h-1.5 rounded-full ${
                            sub.utilizationPct < 65 ? 'bg-[#C2410C]' : 'bg-[#0B4F4A]'
                          }`}
                          style={{ width: `${sub.utilizationPct}%` }}
                        />
                      </div>
                      <span className="font-num text-xs font-medium text-[#334155]">
                        {sub.seats_active}/{sub.seats_purchased}
                      </span>
                    </div>
                  </td>

                  <td className="px-4 py-3.5">
                    <div className="font-num text-xs font-semibold text-[#0F172A]">
                      {formatDatePl(sub.notice.noticeCutoffDate)}
                    </div>
                    <div
                      className={`text-[11px] font-medium ${
                        sub.notice.urgency === 'CRITICAL'
                          ? 'text-[#C2410C]'
                          : sub.notice.urgency === 'WARNING'
                            ? 'text-amber-600'
                            : 'text-[#64748B]'
                      }`}
                    >
                      {sub.auto_renew
                        ? `Auto-odnowienie (${sub.notice.daysUntilNoticeCutoff} dni)`
                        : 'Bez auto-odnowienia'}
                    </div>
                  </td>

                  <td className="px-4 py-3.5">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                        sub.invoice_status === 'OK'
                          ? 'bg-emerald-50 text-[#15803D]'
                          : sub.invoice_status === 'BRAK_FAKTURY'
                            ? 'bg-orange-50 text-[#C2410C]'
                            : 'bg-slate-100 text-[#475569]'
                      }`}
                    >
                      {sub.invoice_status === 'OK' ? (
                        <CheckCircle2 className="h-3 w-3" />
                      ) : (
                        <AlertTriangle className="h-3 w-3" />
                      )}
                      {sub.invoice_status === 'OK'
                        ? 'Faktura OK'
                        : sub.invoice_status === 'BRAK_FAKTURY'
                          ? 'Brak faktury'
                          : 'Do rozliczenia'}
                    </span>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-sm text-[#64748B]">
                    Brak subskrypcji pasujących do wybranych filtrów.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Slide-over detail drawer */}
      {selected && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/40 backdrop-blur-xs">
          <div className="flex h-full w-full max-w-md flex-col bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#D9E2EC] bg-[#F6F8FA] px-5 py-4">
              <div>
                <h3 className="text-base font-bold text-[#0F172A]">{selected.vendor_name}</h3>
                <p className="text-xs text-[#475569]">
                  {selected.category} · {selected.department}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="rounded p-1 text-[#475569] hover:bg-[#EDF1F5]"
                aria-label="Zamknij panel"
              >
                <X className="h-4.5 w-4.5" />
              </button>
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto p-5 text-sm">
              <div className="grid grid-cols-2 gap-3 rounded-lg border border-[#D9E2EC] bg-[#F6F8FA] p-3.5">
                <div>
                  <div className="text-[11px] text-[#64748B]">Koszt roczny (NBP)</div>
                  <div className="font-num text-lg font-bold text-[#0F172A]">
                    {formatPln(selected.annualPln)}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-[#64748B]">Utylizacja licencji</div>
                  <div className="font-num text-lg font-bold text-[#0B4F4A]">
                    {selected.utilizationPct}% ({selected.seats_active}/{selected.seats_purchased})
                  </div>
                </div>
              </div>

              <dl className="space-y-2 text-xs">
                <div className="flex justify-between border-b border-[#EDF1F5] pb-2">
                  <dt className="text-[#64748B]">Właściciel biznesowy</dt>
                  <dd className="font-medium text-[#0F172A]">
                    {selected.owner_name} ({selected.owner_email})
                  </dd>
                </div>
                <div className="flex justify-between border-b border-[#EDF1F5] pb-2">
                  <dt className="text-[#64748B]">Data odnowienia / Wypowiedzenie</dt>
                  <dd className="font-num font-semibold text-[#0F172A]">
                    {formatDatePl(selected.renewal_date)} (do{' '}
                    {formatDatePl(selected.notice.noticeCutoffDate)})
                  </dd>
                </div>
                <div className="flex justify-between border-b border-[#EDF1F5] pb-2">
                  <dt className="text-[#64748B]">Płatność i kraj dostawcy</dt>
                  <dd className="font-medium text-[#0F172A]">
                    {selected.payment_method} · {selected.vendor_country}
                  </dd>
                </div>
                <div className="flex justify-between border-b border-[#EDF1F5] pb-2">
                  <dt className="text-[#64748B]">Typowy rabat rynkowy</dt>
                  <dd className="font-num font-bold text-[#15803D]">
                    {selected.benchmark.typicalDiscountMinPct}–
                    {selected.benchmark.typicalDiscountMaxPct}%
                  </dd>
                </div>
              </dl>

              {selected.contract_notes && (
                <div className="rounded-lg border border-[#D9E2EC] bg-white p-3 text-xs leading-relaxed text-[#334155]">
                  <div className="mb-1 font-semibold text-[#0F172A]">Notatki audytowe</div>
                  {selected.contract_notes}
                </div>
              )}

              {canWrite && (
                <div className="space-y-2.5 border-t border-[#EDF1F5] pt-4">
                  <div className="text-xs font-bold text-[#0F172A]">Szybkie akcje operacyjne</div>
                  {selected.seats_purchased > selected.seats_active && (
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() =>
                        handleQuickPatch(
                          selected.id,
                          { seatsPurchased: Math.max(1, selected.seats_active) },
                          `Dopasowano pulę licencji ${selected.vendor_name} do ${selected.seats_active} aktywnych osób.`
                        )
                      }
                      className="w-full rounded-lg bg-[#0B4F4A] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0F766E] disabled:opacity-60"
                    >
                      Przytnij licencje do aktywnych ({selected.seats_purchased} →{' '}
                      {selected.seats_active})
                    </button>
                  )}

                  <button
                    type="button"
                    disabled={saving}
                    onClick={() =>
                      handleQuickPatch(
                        selected.id,
                        { autoRenew: !selected.auto_renew },
                        selected.auto_renew
                          ? 'Oznaczono umowę jako bez automatycznego odnowienia.'
                          : 'Włączono monitorowanie auto-odnowienia.'
                      )
                    }
                    className="w-full rounded-lg border border-[#D9E2EC] bg-white px-3.5 py-2 text-xs font-semibold text-[#0F172A] hover:bg-[#F6F8FA]"
                  >
                    {selected.auto_renew
                      ? 'Wyłącz flagę auto-odnowienia (po wysłaniu wypowiedzenia)'
                      : 'Przywróć monitorowanie auto-odnowienia'}
                  </button>

                  {selected.is_shadow_it && (
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() =>
                        handleQuickPatch(
                          selected.id,
                          { isShadowIt: false, status: 'ACTIVE' },
                          `Zatwierdzono ${selected.vendor_name} w oficjalnym rejestrze IT.`
                        )
                      }
                      className="w-full rounded-lg border border-emerald-300 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-[#15803D] hover:bg-emerald-100"
                    >
                      Zatwierdź Shadow IT i włącz do oficjalnego stacku
                    </button>
                  )}

                  {canDelete && (
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => handleDelete(selected.id)}
                      className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-semibold text-red-700 hover:bg-red-100"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Usuń subskrypcję z rejestru
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Add Subscription Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl border border-[#D9E2EC] bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#D9E2EC] bg-[#F6F8FA] px-5 py-4">
              <h3 className="text-base font-bold text-[#0F172A]">Nowa subskrypcja SaaS</h3>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="rounded p-1 text-[#475569] hover:bg-[#EDF1F5]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleCreate} className="space-y-3.5 p-5 text-sm">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#334155]">
                    Nazwa dostawcy
                  </label>
                  <input
                    required
                    value={newForm.vendorName}
                    onChange={(e) => setNewForm({ ...newForm, vendorName: e.target.value })}
                    placeholder="np. Intercom, Miro, Datadog"
                    className="w-full rounded-lg border border-[#D9E2EC] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#334155]">Kategoria</label>
                  <select
                    value={newForm.category}
                    onChange={(e) => setNewForm({ ...newForm, category: e.target.value })}
                    className="w-full rounded-lg border border-[#D9E2EC] bg-white px-3 py-2 text-sm"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#334155]">Dział</label>
                  <select
                    value={newForm.department}
                    onChange={(e) => setNewForm({ ...newForm, department: e.target.value })}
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
                  <label className="mb-1 block text-xs font-semibold text-[#334155]">
                    Właściciel
                  </label>
                  <input
                    required
                    value={newForm.ownerName}
                    onChange={(e) => setNewForm({ ...newForm, ownerName: e.target.value })}
                    placeholder="Anna Nowak"
                    className="w-full rounded-lg border border-[#D9E2EC] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#334155]">E-mail</label>
                  <input
                    type="email"
                    required
                    value={newForm.ownerEmail}
                    onChange={(e) => setNewForm({ ...newForm, ownerEmail: e.target.value })}
                    placeholder="anna@firma.pl"
                    className="w-full rounded-lg border border-[#D9E2EC] px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#334155]">
                    Kwota na fakturze
                  </label>
                  <input
                    type="number"
                    min={1}
                    step="0.01"
                    required
                    value={newForm.amountOriginal}
                    onChange={(e) =>
                      setNewForm({ ...newForm, amountOriginal: Number(e.target.value) })
                    }
                    className="font-num w-full rounded-lg border border-[#D9E2EC] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#334155]">Waluta</label>
                  <select
                    value={newForm.currency}
                    onChange={(e) =>
                      setNewForm({
                        ...newForm,
                        currency: e.target.value as 'PLN' | 'USD' | 'EUR' | 'GBP',
                      })
                    }
                    className="w-full rounded-lg border border-[#D9E2EC] bg-white px-3 py-2 text-sm"
                  >
                    <option value="USD">USD</option>
                    <option value="EUR">EUR</option>
                    <option value="PLN">PLN</option>
                    <option value="GBP">GBP</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#334155]">Cykl</label>
                  <select
                    value={newForm.billingCycle}
                    onChange={(e) =>
                      setNewForm({
                        ...newForm,
                        billingCycle: e.target.value as 'MONTHLY' | 'QUARTERLY' | 'ANNUAL',
                      })
                    }
                    className="w-full rounded-lg border border-[#D9E2EC] bg-white px-3 py-2 text-sm"
                  >
                    <option value="ANNUAL">Roczny</option>
                    <option value="MONTHLY">Miesięczny</option>
                    <option value="QUARTERLY">Kwartalny</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-4 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#334155]">Kupione</label>
                  <input
                    type="number"
                    min={1}
                    value={newForm.seatsPurchased}
                    onChange={(e) =>
                      setNewForm({ ...newForm, seatsPurchased: Number(e.target.value) })
                    }
                    className="font-num w-full rounded-lg border border-[#D9E2EC] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#334155]">Aktywne</label>
                  <input
                    type="number"
                    min={0}
                    value={newForm.seatsActive}
                    onChange={(e) => setNewForm({ ...newForm, seatsActive: Number(e.target.value) })}
                    className="font-num w-full rounded-lg border border-[#D9E2EC] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#334155]">
                    Odnowienie
                  </label>
                  <input
                    type="date"
                    required
                    value={newForm.renewalDate}
                    onChange={(e) => setNewForm({ ...newForm, renewalDate: e.target.value })}
                    className="font-num w-full rounded-lg border border-[#D9E2EC] px-2 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#334155]">
                    Wypow. (dni)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={365}
                    value={newForm.noticePeriodDays}
                    onChange={(e) =>
                      setNewForm({ ...newForm, noticePeriodDays: Number(e.target.value) })
                    }
                    className="font-num w-full rounded-lg border border-[#D9E2EC] px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 border-t border-[#EDF1F5] pt-4">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="rounded-lg border border-[#D9E2EC] px-4 py-2 text-xs font-semibold text-[#334155]"
                >
                  Anuluj
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-[#0B4F4A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0F766E] disabled:opacity-60"
                >
                  {saving ? 'Zapisywanie...' : 'Dodaj do rejestru'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
