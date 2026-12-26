import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Download,
  Copy,
  Check,
  Sparkles,
  CalendarClock,
  ShieldAlert,
  FileSpreadsheet,
  Plus,
} from 'lucide-react';
import {
  apiRequest,
  copyTextToClipboard,
  downloadAuthenticatedFile,
  formatDatePl,
  formatPln,
} from '../lib/api';
import type { AppTab, SubscriptionItem } from '../types';

interface RenewalsViewProps {
  subscriptions: SubscriptionItem[];
  onNavigate?: (tab: AppTab) => void;
}

function getDefaultDiscount(sub: SubscriptionItem | undefined): number {
  if (!sub) return 20;
  const mid = Math.round(
    (sub.benchmark.typicalDiscountMinPct + sub.benchmark.typicalDiscountMaxPct) / 2
  );
  return Math.min(45, Math.max(10, mid));
}

export function RenewalsView({ subscriptions, onNavigate }: RenewalsViewProps) {
  const sorted = useMemo(
    () =>
      [...subscriptions]
        .filter((s) => s.status !== 'CANCELLED')
        .sort((a, b) => a.notice.daysUntilNoticeCutoff - b.notice.daysUntilNoticeCutoff),
    [subscriptions]
  );

  const [selectedId, setSelectedId] = useState<string>(() => sorted[0]?.id ?? '');
  const selected = sorted.find((s) => s.id === selectedId) ?? sorted[0];
  const activeSelectedId = selected?.id ?? '';

  const [mode, setMode] = useState<'NEGOTIATE' | 'CANCEL_AUTO_RENEW'>('NEGOTIATE');
  const [language, setLanguage] = useState<'EN' | 'PL'>('EN');
  const [targetDiscount, setTargetDiscount] = useState<number>(() => getDefaultDiscount(selected));
  const [letter, setLetter] = useState<{
    subject: string;
    body: string;
    estimatedAnnualSavingsPln: number;
  } | null>(null);
  const [letterError, setLetterError] = useState<string | null>(null);
  const [downloadError, setDownloadError] = useState<string | null>(null);
  const [downloadingIcs, setDownloadingIcs] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [copied, setCopied] = useState(false);
  const copyTimerRef = useRef<number | null>(null);

  // Sync selectedId, targetDiscount, and clear stale letter whenever active selection changes
  useEffect(() => {
    setSelectedId(activeSelectedId);
    setLetter(null);
    setLetterError(null);
    setCopied(false);
    if (selected) {
      setTargetDiscount(getDefaultDiscount(selected));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeSelectedId]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  async function handleDownloadCalendar() {
    setDownloadingIcs(true);
    setDownloadError(null);
    try {
      await downloadAuthenticatedFile(
        '/api/subscriptions/renewals/calendar.ics',
        'subradar-terminy-wypowiedzen.ics'
      );
    } catch (err) {
      setDownloadError(
        err instanceof Error ? err.message : 'Nie udało się pobrać pliku kalendarza (.ics).'
      );
    } finally {
      setDownloadingIcs(false);
    }
  }

  async function handleGenerateLetter() {
    if (!selected) return;
    setGenerating(true);
    setLetterError(null);
    setCopied(false);
    try {
      const res = await apiRequest<{
        subject: string;
        body: string;
        estimatedAnnualSavingsPln: number;
      }>(`/api/subscriptions/${selected.id}/letter`, {
        method: 'POST',
        body: JSON.stringify({
          mode,
          language,
          targetDiscountPct: targetDiscount,
        }),
      });
      setLetter(res);
    } catch (err) {
      setLetterError(
        err instanceof Error ? err.message : 'Nie udało się wygenerować pisma dla tej umowy.'
      );
    } finally {
      setGenerating(false);
    }
  }

  async function handleCopy() {
    if (!letter) return;
    setLetterError(null);
    const ok = await copyTextToClipboard(`Temat: ${letter.subject}\n\n${letter.body}`);
    if (!ok) {
      setLetterError('Nie udało się skopiować automatycznie — zaznacz treść pisma ręcznie.');
      return;
    }
    setCopied(true);
    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current);
    }
    copyTimerRef.current = window.setTimeout(() => {
      setCopied(false);
      copyTimerRef.current = null;
    }, 2500);
  }

  return (
    <div className="space-y-6">
      {/* Header action bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#D9E2EC] bg-white p-5">
        <div>
          <h2 className="text-base font-bold text-[#0F172A]">
            Tarcza Odnowień i Okna Wypowiedzeń (Notice Cutoff)
          </h2>
          <p className="mt-0.5 text-xs text-[#475569]">
            Sortowanie po ostatecznym dniu na złożenie rezygnacji — nie po dacie faktury.
          </p>
        </div>
        <button
          type="button"
          disabled={downloadingIcs || sorted.length === 0}
          onClick={handleDownloadCalendar}
          className="inline-flex items-center gap-2 rounded-lg bg-[#0B4F4A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0F766E] disabled:opacity-50"
        >
          <Download className="h-4 w-4" />
          {downloadingIcs ? 'Pobieranie...' : 'Pobierz kalendarz wypowiedzeń (.ics)'}
        </button>
      </div>

      {downloadError && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-medium text-red-700">
          {downloadError}
        </div>
      )}

      {sorted.length === 0 ? (
        <div className="rounded-xl border border-[#D9E2EC] bg-white p-10 text-center">
          <CalendarClock className="mx-auto h-8 w-8 text-[#94A3B8]" />
          <h3 className="mt-3 text-base font-bold text-[#0F172A]">
            Brak aktywnych umów do monitorowania
          </h3>
          <p className="mx-auto mt-1 max-w-md text-xs text-[#64748B]">
            Dodaj subskrypcje SaaS lub wgraj wyciąg bankowy CSV, aby SubRadar wyliczył terminy
            wypowiedzeń (notice cutoff), dobrał benchmarki rabatowe i wygenerował pisma.
          </p>
          {onNavigate && (
            <div className="mt-5 flex justify-center gap-2">
              <button
                type="button"
                onClick={() => onNavigate('subscriptions')}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B4F4A] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0F766E]"
              >
                <Plus className="h-3.5 w-3.5" />
                Dodaj subskrypcję
              </button>
              <button
                type="button"
                onClick={() => onNavigate('import')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#D9E2EC] bg-white px-3.5 py-2 text-xs font-semibold text-[#0F172A] hover:bg-[#F6F8FA]"
              >
                <FileSpreadsheet className="h-3.5 w-3.5" />
                Skanuj wyciąg CSV
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Left: Renewal Timeline List */}
          <section className="overflow-hidden rounded-xl border border-[#D9E2EC] bg-white lg:col-span-5">
            <div className="border-b border-[#D9E2EC] bg-[#F6F8FA] px-4 py-3 text-xs font-semibold text-[#475569]">
              Nadchodzące terminy decyzyjne ({sorted.length})
            </div>
            <div className="max-h-[640px] divide-y divide-[#EDF1F5] overflow-y-auto">
              {sorted.map((sub) => {
                const isSelected = sub.id === selected?.id;
                const urgent =
                  sub.notice.urgency === 'CRITICAL' || sub.notice.urgency === 'EXPIRED_LOCKED';
                return (
                  <button
                    key={sub.id}
                    type="button"
                    onClick={() => setSelectedId(sub.id)}
                    className={`flex w-full items-start justify-between gap-3 px-4 py-3.5 text-left transition-colors ${
                      isSelected ? 'bg-teal-50/70' : 'hover:bg-[#F6F8FA]'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="truncate text-sm font-semibold text-[#0F172A]">
                          {sub.vendor_name}
                        </span>
                        {sub.billing_cycle === 'ANNUAL' && (
                          <span className="rounded bg-[#EDF1F5] px-1.5 py-0.5 text-[10px] font-semibold text-[#334155]">
                            Roczna
                          </span>
                        )}
                      </div>
                      <div className="mt-1 flex items-center gap-2 text-xs text-[#64748B]">
                        <CalendarClock className="h-3.5 w-3.5" />
                        <span>
                          Decyzja do{' '}
                          <strong className="font-num text-[#0F172A]">
                            {formatDatePl(sub.notice.noticeCutoffDate)}
                          </strong>
                        </span>
                      </div>
                    </div>
                    <div className="shrink-0 text-right">
                      <div className="font-num text-xs font-bold text-[#0F172A]">
                        {formatPln(sub.annualPln)}/rok
                      </div>
                      <span
                        className={`font-num mt-1 inline-block rounded px-1.5 py-0.5 text-[10px] font-bold ${
                          urgent
                            ? 'bg-orange-100 text-[#C2410C]'
                            : sub.notice.urgency === 'WARNING'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-slate-100 text-[#475569]'
                        }`}
                      >
                        {sub.notice.daysUntilNoticeCutoff < 0
                          ? 'Okno zamknięte'
                          : `za ${sub.notice.daysUntilNoticeCutoff} dni`}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Right: Negotiation Benchmark & Letter Generator */}
          <section className="rounded-xl border border-[#D9E2EC] bg-white p-5 lg:col-span-7">
            {selected ? (
              <div className="space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#EDF1F5] pb-4">
                  <div>
                    <h3 className="text-lg font-bold text-[#0F172A]">{selected.vendor_name}</h3>
                    <p className="text-xs text-[#475569]">
                      Koniec umowy: {formatDatePl(selected.renewal_date)} · Okres wypowiedzenia:{' '}
                      {selected.notice_period_days} dni · Aktywne licencje: {selected.seats_active}/
                      {selected.seats_purchased}
                    </p>
                  </div>
                  <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-right">
                    <div className="text-[10px] font-semibold text-[#15803D]">
                      Benchmark rabatowy rynku
                    </div>
                    <div className="font-num text-base font-bold text-[#15803D]">
                      {selected.benchmark.typicalDiscountMinPct}–
                      {selected.benchmark.typicalDiscountMaxPct}% taniej
                    </div>
                  </div>
                </div>

                {/* Leverage points */}
                <div className="rounded-lg border border-[#D9E2EC] bg-[#F6F8FA] p-4">
                  <div className="mb-2 flex items-center gap-1.5 text-xs font-bold text-[#0F172A]">
                    <ShieldAlert className="h-4 w-4 text-[#0B4F4A]" />
                    Argumenty negocjacyjne dla {selected.benchmark.displayName}
                  </div>
                  <ul className="space-y-1.5 text-xs leading-relaxed text-[#334155]">
                    {selected.benchmark.negotiationLeveragePl.map((tip, i) => (
                      <li key={i} className="flex gap-2">
                        <span className="font-num font-bold text-[#0B4F4A]">{i + 1}.</span>
                        <span>{tip}</span>
                      </li>
                    ))}
                  </ul>
                  {selected.benchmark.alternativeVendors.length > 0 && (
                    <div className="mt-3 border-t border-[#D9E2EC] pt-2 text-[11px] text-[#475569]">
                      Alternatywy do wskazania jako BATNA:{' '}
                      <strong className="text-[#0F172A]">
                        {selected.benchmark.alternativeVendors.join(', ')}
                      </strong>
                    </div>
                  )}
                </div>

                {/* Letter Generator controls */}
                <div className="space-y-3 rounded-lg border border-[#D9E2EC] p-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex rounded-lg border border-[#D9E2EC] bg-[#F6F8FA] p-0.5 text-xs font-semibold">
                      <button
                        type="button"
                        onClick={() => setMode('NEGOTIATE')}
                        className={`rounded-md px-3 py-1.5 ${
                          mode === 'NEGOTIATE'
                            ? 'bg-white text-[#0B4F4A] shadow-xs'
                            : 'text-[#475569]'
                        }`}
                      >
                        Mail negocjacyjny
                      </button>
                      <button
                        type="button"
                        onClick={() => setMode('CANCEL_AUTO_RENEW')}
                        className={`rounded-md px-3 py-1.5 ${
                          mode === 'CANCEL_AUTO_RENEW'
                            ? 'bg-white text-[#C2410C] shadow-xs'
                            : 'text-[#475569]'
                        }`}
                      >
                        Wypowiedzenie auto-odnowienia
                      </button>
                    </div>

                    <div className="flex rounded-lg border border-[#D9E2EC] bg-[#F6F8FA] p-0.5 text-xs font-semibold">
                      <button
                        type="button"
                        onClick={() => setLanguage('EN')}
                        className={`rounded-md px-2.5 py-1.5 ${
                          language === 'EN' ? 'bg-white text-[#0F172A] shadow-xs' : 'text-[#475569]'
                        }`}
                      >
                        English
                      </button>
                      <button
                        type="button"
                        onClick={() => setLanguage('PL')}
                        className={`rounded-md px-2.5 py-1.5 ${
                          language === 'PL' ? 'bg-white text-[#0F172A] shadow-xs' : 'text-[#475569]'
                        }`}
                      >
                        Polski
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center gap-4">
                    <div className="flex-1">
                      <div className="mb-1 flex justify-between text-xs">
                        <span className="font-medium text-[#334155]">Docelowy rabat w ofercie</span>
                        <span className="font-num font-bold text-[#0B4F4A]">{targetDiscount}%</span>
                      </div>
                      <input
                        type="range"
                        min={10}
                        max={45}
                        value={targetDiscount}
                        onChange={(e) => setTargetDiscount(Number(e.target.value))}
                        className="subradar-slider w-full"
                        aria-label="Docelowy rabat w procentach"
                      />
                    </div>
                    <button
                      type="button"
                      disabled={generating}
                      onClick={handleGenerateLetter}
                      className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-[#0B4F4A] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#0F766E] disabled:opacity-60"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      {generating ? 'Generowanie...' : 'Wygeneruj pismo'}
                    </button>
                  </div>
                </div>

                {letterError && (
                  <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-medium text-red-700">
                    {letterError}
                  </div>
                )}

                {letter && (
                  <div className="rounded-lg border border-[#D9E2EC] bg-[#F6F8FA] p-4">
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[#D9E2EC] pb-2.5">
                      <div>
                        <div className="text-[11px] text-[#64748B]">Szacowana oszczędność roczna</div>
                        <div className="font-num text-sm font-bold text-[#15803D]">
                          {formatPln(letter.estimatedAnnualSavingsPln)} / rok
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={handleCopy}
                        className="inline-flex items-center gap-1.5 rounded-md border border-[#D9E2EC] bg-white px-3 py-1.5 text-xs font-semibold text-[#0F172A] hover:bg-[#EDF1F5]"
                      >
                        {copied ? (
                          <>
                            <Check className="h-3.5 w-3.5 text-[#15803D]" />
                            Skopiowano
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" />
                            Kopiuj do schowka
                          </>
                        )}
                      </button>
                    </div>
                    <div className="mb-2 text-xs font-bold text-[#0F172A]">
                      Temat: {letter.subject}
                    </div>
                    <pre className="max-h-72 overflow-y-auto whitespace-pre-wrap rounded-md border border-[#D9E2EC] bg-white p-3.5 font-sans text-xs leading-relaxed text-[#1E293B]">
                      {letter.body}
                    </pre>
                  </div>
                )}
              </div>
            ) : (
              <p className="text-sm text-[#64748B]">Brak aktywnych umów do analizy.</p>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
