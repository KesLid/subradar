import { useCallback, useEffect, useState } from 'react';
import {
  Upload,
  FileSpreadsheet,
  Sparkles,
  CheckCircle2,
  ShieldAlert,
  Coins,
} from 'lucide-react';
import { apiRequest, formatDatePl, formatOriginalCurrency, formatPln } from '../lib/api';
import type { CsvPreviewResponse, UserRole } from '../types';

interface ImportViewProps {
  userRole: UserRole;
  onGlobalRefresh: () => Promise<void>;
}

interface ImportHistoryItem {
  id: string;
  filename: string;
  bank_format: string;
  rows_parsed: number;
  vendors_matched: number;
  shadow_it_detected: number;
  fx_loss_detected_pln: number;
  imported_by: string;
  created_at: string;
}

export function ImportView({ userRole, onGlobalRefresh }: ImportViewProps) {
  const [preview, setPreview] = useState<CsvPreviewResponse | null>(null);
  const [selectedVendors, setSelectedVendors] = useState<Record<string, boolean>>({});
  const [history, setHistory] = useState<ImportHistoryItem[]>([]);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [committing, setCommitting] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const canImport = userRole !== 'VIEWER';

  const loadHistory = useCallback(async () => {
    setHistoryError(null);
    try {
      const res = await apiRequest<{ history: ImportHistoryItem[] }>('/api/imports/history');
      setHistory(res.history);
    } catch (err) {
      setHistoryError(
        err instanceof Error ? err.message : 'Nie udało się pobrać historii importów.'
      );
    }
  }, []);

  useEffect(() => {
    void loadHistory();
  }, [loadHistory]);

  async function runPreview(filename: string, csvText: string) {
    setLoading(true);
    setError(null);
    setStatusMsg(null);
    try {
      const res = await apiRequest<CsvPreviewResponse>('/api/imports/preview', {
        method: 'POST',
        body: JSON.stringify({ filename, csvText }),
      });
      setPreview(res);
      const initialSel: Record<string, boolean> = {};
      for (const v of res.vendors) {
        initialSel[v.vendorName] = !v.alreadyTracked && v.originalAmount > 0;
      }
      setSelectedVendors(initialSel);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Nie udało się przeanalizować pliku CSV.');
    } finally {
      setLoading(false);
    }
  }

  async function handleLoadSample() {
    setLoading(true);
    setError(null);
    setStatusMsg(null);
    try {
      const sample = await apiRequest<{ filename: string; csvText: string }>(
        '/api/imports/sample-csv'
      );
      await runPreview(sample.filename, sample.csvText);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Błąd ładowania próbki.');
      setLoading(false);
    }
  }

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    // Reset input value so selecting the same file again still triggers onChange
    e.target.value = '';
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setError('Plik przekracza limit 5 MB.');
      return;
    }
    try {
      const text = await file.text();
      await runPreview(file.name, text);
    } catch {
      setError('Nie udało się odczytać wybranego pliku CSV.');
    }
  }

  async function handleCommit() {
    if (!preview) return;
    const chosen = preview.vendors.filter(
      (v) => selectedVendors[v.vendorName] && !v.alreadyTracked && v.originalAmount > 0
    );
    if (chosen.length === 0) {
      setError('Zaznacz przynajmniej jedno nowe narzędzie z poprawną kwotą do dodania do rejestru.');
      return;
    }
    setCommitting(true);
    setError(null);
    try {
      const res = await apiRequest<{ addedCount: number; shadowCount: number }>(
        '/api/imports/commit',
        {
          method: 'POST',
          body: JSON.stringify({
            filename: preview.filename,
            bankFormat: preview.bankFormat,
            rowsParsed: preview.rowsParsed,
            fxLossDetectedPln: preview.totalFxSpreadLossPln,
            vendors: chosen.map((v) => ({
              vendorName: v.vendorName,
              category: v.category,
              department: v.department,
              vendorCountry: v.vendorCountry,
              vatScheme: v.vatScheme,
              currency: v.currency,
              originalAmount: v.originalAmount,
              isShadowItCandidate: v.isShadowItCandidate,
            })),
          }),
        }
      );
      setStatusMsg(
        res.addedCount > 0
          ? `Zapisano ${res.addedCount} nowych narzędzi SaaS w rejestrze (w tym ${res.shadowCount} oznaczonych jako Shadow IT) oraz zaktualizowano pulpit CFO.`
          : 'Wybrane narzędzia znajdowały się już w rejestrze — nie dodano duplikatów.'
      );
      setPreview(null);
      await loadHistory();
      await onGlobalRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Nie udało się zapisać importu.');
    } finally {
      setCommitting(false);
    }
  }

  const selectedCount = preview
    ? preview.vendors.filter(
        (v) => selectedVendors[v.vendorName] && !v.alreadyTracked && v.originalAmount > 0
      ).length
    : 0;
  const allAlreadyTracked =
    preview !== null && preview.vendors.length > 0 && preview.vendors.every((v) => v.alreadyTracked);

  return (
    <div className="space-y-6">
      {/* Upload & Sample trigger */}
      <section className="rounded-xl border border-[#D9E2EC] bg-white p-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-base font-bold text-[#0F172A]">
              Skaner wyciągów bankowych i kart firmowych (Shadow IT + Spread FX)
            </h2>
            <p className="mt-1 text-xs text-[#475569]">
              Obsługuje eksporty CSV z mBank, ING, PKO BP, Revolut Business oraz Wise. Plik jest
              walidowany lokalnie na serwerze bez wysyłania danych do zewnętrznych API.
            </p>
          </div>

          <button
            type="button"
            disabled={loading}
            onClick={handleLoadSample}
            className="inline-flex shrink-0 items-center gap-2 rounded-lg bg-[#0B4F4A] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#0F766E] disabled:opacity-60"
          >
            <Sparkles className="h-4 w-4" />
            {loading ? 'Analiza wyciągu...' : 'Przetestuj na przykładowym wyciągu mBank'}
          </button>
        </div>

        <label className="mt-5 flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-[#CBD5E1] bg-[#F6F8FA] px-6 py-8 text-center transition-colors hover:border-[#0B4F4A] hover:bg-teal-50/30">
          <Upload className="h-7 w-7 text-[#0B4F4A]" />
          <span className="mt-2 text-sm font-semibold text-[#0F172A]">
            Wybierz plik CSV z wyciągiem kart firmowych
          </span>
          <span className="mt-1 text-xs text-[#64748B]">
            Maksymalny rozmiar 5 MB · Automatyczne wykrywanie separatora (; lub ,) i walut
          </span>
          <input
            type="file"
            accept=".csv,text/csv"
            onChange={handleFileChange}
            className="hidden"
          />
        </label>

        {error && (
          <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-medium text-red-700">
            {error}
          </div>
        )}
        {statusMsg && (
          <div className="mt-4 flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-[#15803D]">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{statusMsg}</span>
          </div>
        )}
      </section>

      {/* Preview Results */}
      {preview && (
        <section className="overflow-hidden rounded-xl border border-[#0B4F4A] bg-white">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#D9E2EC] bg-[#F6F8FA] px-5 py-4">
            <div>
              <div className="flex items-center gap-2 text-sm font-bold text-[#0F172A]">
                <FileSpreadsheet className="h-4 w-4 text-[#0B4F4A]" />
                Wynik skanowania: {preview.filename}
              </div>
              <div className="mt-0.5 text-xs text-[#475569]">
                Wykryty format: <strong>{preview.bankFormat}</strong> · Przeskanowano{' '}
                {preview.rowsParsed} wierszy · Dopasowano {preview.saasTransactionsMatched}{' '}
                transakcji SaaS
              </div>
            </div>

            <div className="flex items-center gap-4 text-xs">
              <div className="rounded-lg border border-orange-200 bg-orange-50 px-3 py-1.5">
                <span className="text-[#475569]">Nowe Shadow IT: </span>
                <strong className="font-num text-[#C2410C]">{preview.shadowItCount}</strong>
              </div>
              <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5">
                <Coins className="mr-1 inline h-3.5 w-3.5 text-amber-700" />
                <span className="text-[#475569]">Spread FX vs NBP: </span>
                <strong className="font-num text-[#C2410C]">
                  {formatPln(preview.totalFxSpreadLossPln)}/mc
                </strong>
              </div>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#D9E2EC] bg-white text-[#64748B]">
                  <th className="px-4 py-3">Importuj</th>
                  <th className="px-4 py-3">Rozpoznany dostawca</th>
                  <th className="px-4 py-3">Kategoria / VAT</th>
                  <th className="px-4 py-3 text-right">Kwota waluta</th>
                  <th className="px-4 py-3 text-right">Pobrano (PLN)</th>
                  <th className="px-4 py-3 text-right">Strata FX vs NBP</th>
                  <th className="px-4 py-3">Status w rejestrze</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDF1F5]">
                {preview.vendors.map((v) => (
                  <tr key={v.vendorName} className="hover:bg-[#F6F8FA]">
                    <td className="px-4 py-3">
                      <input
                        type="checkbox"
                        aria-label={`Importuj ${v.vendorName}`}
                        disabled={v.alreadyTracked || !canImport || v.originalAmount <= 0}
                        checked={Boolean(selectedVendors[v.vendorName])}
                        onChange={(e) =>
                          setSelectedVendors((prev) => ({
                            ...prev,
                            [v.vendorName]: e.target.checked,
                          }))
                        }
                        className="h-4 w-4 accent-[#0B4F4A]"
                      />
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-[#0F172A]">{v.vendorName}</div>
                      <div className="truncate text-[11px] text-[#64748B]">
                        {v.rawDescriptions[0]}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="text-[#0F172A]">{v.category}</div>
                      <div className="text-[11px] text-[#64748B]">{v.vatScheme}</div>
                    </td>
                    <td className="font-num px-4 py-3 text-right text-[#334155]">
                      {formatOriginalCurrency(v.originalAmount, v.currency)}
                    </td>
                    <td className="font-num px-4 py-3 text-right font-semibold text-[#0F172A]">
                      {formatPln(v.chargedPln)}
                    </td>
                    <td className="font-num px-4 py-3 text-right font-semibold text-[#C2410C]">
                      {v.fxSpreadLossPln > 0 ? `-${formatPln(v.fxSpreadLossPln)}` : '0 zł'}
                    </td>
                    <td className="px-4 py-3">
                      {v.alreadyTracked ? (
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-[#475569]">
                          Już w rejestrze
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-orange-100 px-2 py-0.5 text-[11px] font-bold text-[#C2410C]">
                          <ShieldAlert className="h-3 w-3" />
                          Nowe Shadow IT
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
                {preview.vendors.length === 0 && (
                  <tr>
                    <td colSpan={7} className="px-4 py-8 text-center text-xs text-[#64748B]">
                      Nie rozpoznano znanych dostawców SaaS w przesłanym wyciągu. Sprawdź kolumny z
                      opisem operacji i kwotą.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {canImport ? (
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#D9E2EC] bg-[#F6F8FA] px-5 py-3.5">
              <span className="text-xs text-[#475569]">
                {allAlreadyTracked ? (
                  'Wszystkie wykryte narzędzia znajdują się już w rejestrze.'
                ) : (
                  <>
                    Zaznaczono <strong>{selectedCount}</strong> nowych narzędzi do dodania.
                  </>
                )}
              </span>
              <button
                type="button"
                disabled={committing || selectedCount === 0}
                onClick={handleCommit}
                className="rounded-lg bg-[#0B4F4A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0F766E] disabled:opacity-50"
              >
                {committing ? 'Zapisywanie...' : 'Zapisz wykryte narzędzia w rejestrze'}
              </button>
            </div>
          ) : (
            <div className="border-t border-[#D9E2EC] bg-[#F6F8FA] px-5 py-3 text-xs text-[#64748B]">
              Tryb tylko do odczytu (VIEWER) — podgląd skanera jest dostępny, ale zapis do rejestru
              wymaga roli ADMIN, FINANCE lub IT_SECURITY.
            </div>
          )}
        </section>
      )}

      {historyError && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-medium text-red-700">
          {historyError}
        </div>
      )}

      {/* Past imports */}
      {history.length > 0 && (
        <section className="overflow-hidden rounded-xl border border-[#D9E2EC] bg-white">
          <div className="border-b border-[#D9E2EC] bg-[#F6F8FA] px-5 py-3.5 text-sm font-bold text-[#0F172A]">
            Historia zaimportowanych wyciągów
          </div>
          <div className="divide-y divide-[#EDF1F5]">
            {history.map((h) => (
              <div
                key={h.id}
                className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 text-xs"
              >
                <div>
                  <div className="font-semibold text-[#0F172A]">{h.filename}</div>
                  <div className="text-[#64748B]">
                    {h.bank_format} · {h.imported_by} · {formatDatePl(h.created_at)}
                  </div>
                </div>
                <div className="flex items-center gap-4">
                  <span className="font-num text-[#334155]">{h.vendors_matched} dostawców</span>
                  <span className="font-num font-semibold text-[#C2410C]">
                    Shadow IT: {h.shadow_it_detected}
                  </span>
                  <span className="font-num font-semibold text-[#0F172A]">
                    Spread FX: {formatPln(h.fx_loss_detected_pln)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
