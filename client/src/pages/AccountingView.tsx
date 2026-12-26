import { useEffect, useState } from 'react';
import { Download, CheckCircle2, AlertTriangle, Clock } from 'lucide-react';
import { apiRequest, formatOriginalCurrency, formatPln, formatPlnExact } from '../lib/api';
import type { UserRole } from '../types';

interface AccountingViewProps {
  userRole: UserRole;
  onGlobalRefresh: () => Promise<void>;
}

interface VatItem {
  id: string;
  vendor_name: string;
  owner_name: string;
  owner_email: string;
  amount_original: number;
  currency: string;
  amount_pln_monthly: number;
  payment_method: string;
  vendor_country: string;
  vat_scheme: 'KSEF_PL_23' | 'IMPORT_USLUG_UE' | 'IMPORT_USLUG_NON_UE';
  invoice_status: 'OK' | 'BRAK_FAKTURY' | 'DO_ROZLICZENIA';
  ksef_ref: string | null;
  nbpRate: number;
  estimatedMonthlyFxLossPln: number;
  vatReverseChargePln: number;
}

interface VatReportResponse {
  summary: {
    totalItems: number;
    missingInvoicesCount: number;
    pendingSettlementCount: number;
    importUslugMonthlyPln: number;
    vatReverseChargeMonthlyPln: number;
    totalMonthlyFxLossPln: number;
    totalAnnualFxLossPln: number;
  };
  items: VatItem[];
}

const VAT_LABELS: Record<string, string> = {
  KSEF_PL_23: 'KSeF PL (23%)',
  IMPORT_USLUG_UE: 'Import usług UE (art. 28b)',
  IMPORT_USLUG_NON_UE: 'Import usług spoza UE',
};

export function AccountingView({ userRole, onGlobalRefresh }: AccountingViewProps) {
  const [report, setReport] = useState<VatReportResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const canEditFinance = userRole === 'ADMIN' || userRole === 'FINANCE';

  async function loadReport() {
    setLoading(true);
    try {
      const res = await apiRequest<VatReportResponse>('/api/accounting/vat-report');
      setReport(res);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadReport();
  }, []);

  async function updateInvoiceStatus(
    id: string,
    invoiceStatus: 'OK' | 'BRAK_FAKTURY' | 'DO_ROZLICZENIA'
  ) {
    setUpdatingId(id);
    try {
      await apiRequest(`/api/accounting/subscriptions/${id}/invoice`, {
        method: 'PATCH',
        body: JSON.stringify({ invoiceStatus }),
      });
      await loadReport();
      await onGlobalRefresh();
    } finally {
      setUpdatingId(null);
    }
  }

  if (loading || !report) {
    return <div className="h-72 animate-pulse rounded-xl border border-[#D9E2EC] bg-white" />;
  }

  return (
    <div className="space-y-6">
      {/* KPI bar */}
      <div className="grid divide-y divide-[#D9E2EC] overflow-hidden rounded-xl border border-[#D9E2EC] bg-white sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:grid-cols-4">
        <div className="p-5">
          <div className="text-xs font-medium text-[#475569]">Brakujące faktury przed JPK_V7M</div>
          <div className="font-num mt-1 text-2xl font-bold text-[#C2410C]">
            {report.summary.missingInvoicesCount} szt.
          </div>
          <div className="mt-1 text-xs text-[#64748B]">
            Do rozliczenia: {report.summary.pendingSettlementCount} szt.
          </div>
        </div>
        <div className="p-5">
          <div className="text-xs font-medium text-[#475569]">Import Usług (zagraniczny SaaS)</div>
          <div className="font-num mt-1 text-2xl font-bold text-[#0F172A]">
            {formatPln(report.summary.importUslugMonthlyPln)} / mc
          </div>
          <div className="mt-1 text-xs text-[#64748B]">
            VAT należny/naliczony 23%: {formatPln(report.summary.vatReverseChargeMonthlyPln)}
          </div>
        </div>
        <div className="p-5">
          <div className="text-xs font-medium text-[#475569]">Strata na spreadzie FX kart PLN</div>
          <div className="font-num mt-1 text-2xl font-bold text-[#C2410C]">
            {formatPln(report.summary.totalAnnualFxLossPln)} / rok
          </div>
          <div className="mt-1 text-xs text-[#64748B]">
            ({formatPln(report.summary.totalMonthlyFxLossPln)} miesięcznie)
          </div>
        </div>
        <div className="flex flex-col justify-center p-5">
          <a
            href="/api/accounting/export.csv"
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#0B4F4A] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#0F766E]"
          >
            <Download className="h-4 w-4" />
            Eksport paczki CSV dla księgowości
          </a>
          <span className="mt-1.5 text-center text-[11px] text-[#64748B]">
            UTF-8 BOM · Neutralizacja CSV Injection
          </span>
        </div>
      </div>

      {/* Ledger */}
      <div className="overflow-hidden rounded-xl border border-[#D9E2EC] bg-white">
        <div className="border-b border-[#D9E2EC] bg-[#F6F8FA] px-5 py-3.5 text-sm font-bold text-[#0F172A]">
          Ewidencja faktur SaaS, Importu Usług (art. 28b) i KSeF
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#D9E2EC] bg-white text-[#64748B]">
                <th className="px-4 py-3">Dostawca i kraj</th>
                <th className="px-4 py-3">Schemat VAT / KSeF</th>
                <th className="px-4 py-3">Właściciel dokumentu</th>
                <th className="px-4 py-3 text-right">Kwota / NBP</th>
                <th className="px-4 py-3 text-right">Spread FX / mc</th>
                <th className="px-4 py-3">Status faktury</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EDF1F5]">
              {report.items.map((item) => (
                <tr key={item.id} className="hover:bg-[#F6F8FA]">
                  <td className="px-4 py-3">
                    <div className="font-semibold text-[#0F172A]">{item.vendor_name}</div>
                    <div className="text-[11px] text-[#64748B]">
                      {item.vendor_country} · {item.payment_method}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-medium text-[#0F172A]">
                      {VAT_LABELS[item.vat_scheme] ?? item.vat_scheme}
                    </div>
                    {item.ksef_ref && (
                      <div className="font-num text-[10px] text-[#0B4F4A]">
                        KSeF: {item.ksef_ref}
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <div className="text-[#0F172A]">{item.owner_name}</div>
                    <div className="text-[11px] text-[#64748B]">{item.owner_email}</div>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="font-num font-bold text-[#0F172A]">
                      {formatPlnExact(item.amount_pln_monthly)}
                    </div>
                    <div className="font-num text-[11px] text-[#64748B]">
                      {formatOriginalCurrency(item.amount_original, item.currency)} (kurs{' '}
                      {item.nbpRate.toFixed(2)})
                    </div>
                  </td>
                  <td className="font-num px-4 py-3 text-right font-semibold text-[#C2410C]">
                    {item.estimatedMonthlyFxLossPln > 0
                      ? `-${formatPlnExact(item.estimatedMonthlyFxLossPln)}`
                      : '0,00 zł'}
                  </td>
                  <td className="px-4 py-3">
                    {canEditFinance ? (
                      <select
                        disabled={updatingId === item.id}
                        value={item.invoice_status}
                        onChange={(e) =>
                          updateInvoiceStatus(
                            item.id,
                            e.target.value as 'OK' | 'BRAK_FAKTURY' | 'DO_ROZLICZENIA'
                          )
                        }
                        className={`rounded-md border px-2.5 py-1 text-xs font-semibold ${
                          item.invoice_status === 'OK'
                            ? 'border-emerald-200 bg-emerald-50 text-[#15803D]'
                            : item.invoice_status === 'BRAK_FAKTURY'
                              ? 'border-orange-200 bg-orange-50 text-[#C2410C]'
                              : 'border-[#D9E2EC] bg-white text-[#475569]'
                        }`}
                      >
                        <option value="OK">Faktura OK</option>
                        <option value="DO_ROZLICZENIA">Do rozliczenia</option>
                        <option value="BRAK_FAKTURY">Brak faktury</option>
                      </select>
                    ) : (
                      <span className="inline-flex items-center gap-1 font-semibold">
                        {item.invoice_status === 'OK' ? (
                          <CheckCircle2 className="h-3.5 w-3.5 text-[#15803D]" />
                        ) : item.invoice_status === 'BRAK_FAKTURY' ? (
                          <AlertTriangle className="h-3.5 w-3.5 text-[#C2410C]" />
                        ) : (
                          <Clock className="h-3.5 w-3.5 text-[#64748B]" />
                        )}
                        {item.invoice_status}
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
