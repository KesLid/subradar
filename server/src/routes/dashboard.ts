import { Router } from 'express';
import { getDb } from '../db/database.js';
import { requireAuth } from '../middleware/auth.js';
import { calculateNoticeWindow, findVendorBenchmark } from '../services/benchmarks.js';

export const dashboardRouter = Router();
dashboardRouter.use(requireAuth);

interface SubRow {
  id: string;
  vendor_name: string;
  category: string;
  department: string;
  owner_name: string;
  billing_cycle: string;
  amount_original: number;
  currency: string;
  amount_pln_monthly: number;
  seats_purchased: number;
  seats_active: number;
  renewal_date: string;
  notice_period_days: number;
  auto_renew: number;
  status: string;
  is_shadow_it: number;
  payment_method: string;
  vat_scheme: string;
  invoice_status: string;
}

dashboardRouter.get('/summary', (req, res) => {
  const db = getDb();
  const orgId = req.authUser!.orgId;

  const org = db
    .prepare('SELECT id, name, nip, employee_count, fx_spread_pct FROM organizations WHERE id = ?')
    .get(orgId) as { id: string; name: string; nip: string; employee_count: number; fx_spread_pct: number };

  const subs = db
    .prepare("SELECT * FROM subscriptions WHERE org_id = ? AND status != 'CANCELLED'")
    .all(orgId) as unknown as SubRow[];

  const history = db
    .prepare('SELECT month_key, total_pln, shadow_it_pln, fx_loss_pln, reclaimed_pln FROM spend_history WHERE org_id = ? ORDER BY month_key ASC')
    .all(orgId);

  const zombieSeats = db
    .prepare(`
      SELECT l.id, l.seat_cost_pln, l.status, e.full_name AS employee_name, e.status AS employee_status, s.vendor_name
      FROM license_assignments l
      JOIN employees e ON e.id = l.employee_id
      JOIN subscriptions s ON s.id = l.subscription_id
      WHERE l.org_id = ? AND l.status != 'REVOKED' AND s.status != 'CANCELLED' AND (l.status = 'INACTIVE_ZOMBIE' OR e.status != 'ACTIVE')
    `)
    .all(orgId) as Array<{
      id: string;
      seat_cost_pln: number;
      status: string;
      employee_name: string;
      employee_status: string;
      vendor_name: string;
    }>;

  const revokedSavingsRow = db
    .prepare(`
      SELECT COALESCE(SUM(seat_cost_pln), 0) AS monthly_reclaimed
      FROM license_assignments
      WHERE org_id = ? AND status = 'REVOKED'
    `)
    .get(orgId) as { monthly_reclaimed: number };

  let monthlySpendPln = 0;
  let unusedSeatsSavingsMonthly = 0;
  let fxSpreadLossMonthly = 0;
  let negotiationSavingsAnnual = 0;
  let shadowItCount = 0;
  let shadowItMonthlyPln = 0;
  let missingInvoicesCount = 0;
  let upcomingTrapsCount = 0;

  const byDepartment = new Map<string, { department: string; monthlyPln: number; toolsCount: number }>();
  const byCurrency = new Map<string, { currency: string; monthlyPln: number; count: number }>();
  const byCategory = new Map<string, SubRow[]>();

  const alerts: Array<{
    id: string;
    type: 'RENEWAL_TRAP' | 'SHADOW_IT' | 'ZOMBIE_LICENSES' | 'VAT_MISSING' | 'OVERLAP';
    severity: 'CRITICAL' | 'HIGH' | 'MEDIUM';
    title: string;
    detail: string;
    impactPlnAnnual: number;
    targetTab: string;
  }> = [];

  for (const sub of subs) {
    monthlySpendPln += sub.amount_pln_monthly;

    // Department aggregation
    const dep = byDepartment.get(sub.department) ?? {
      department: sub.department,
      monthlyPln: 0,
      toolsCount: 0,
    };
    dep.monthlyPln = Math.round((dep.monthlyPln + sub.amount_pln_monthly) * 100) / 100;
    dep.toolsCount += 1;
    byDepartment.set(sub.department, dep);

    // Currency aggregation
    const cur = byCurrency.get(sub.currency) ?? { currency: sub.currency, monthlyPln: 0, count: 0 };
    cur.monthlyPln = Math.round((cur.monthlyPln + sub.amount_pln_monthly) * 100) / 100;
    cur.count += 1;
    byCurrency.set(sub.currency, cur);

    // Category grouping for overlap detector
    const catList = byCategory.get(sub.category) ?? [];
    catList.push(sub);
    byCategory.set(sub.category, catList);

    // Unused seats waste
    if (sub.seats_purchased > sub.seats_active && sub.seats_purchased > 0) {
      const wasteRatio = (sub.seats_purchased - sub.seats_active) / sub.seats_purchased;
      unusedSeatsSavingsMonthly += sub.amount_pln_monthly * wasteRatio;
    }

    // FX card spread bleed on foreign currency billed to PLN card
    if (sub.currency !== 'PLN' && sub.payment_method.toLowerCase().includes('pln')) {
      fxSpreadLossMonthly += sub.amount_pln_monthly * ((org?.fx_spread_pct ?? 3.8) / 100);
    }

    // Benchmark negotiation opportunity on annual contracts or >1500 PLN/mo
    if (sub.billing_cycle === 'ANNUAL' || sub.amount_pln_monthly >= 1500) {
      const bm = findVendorBenchmark(sub.vendor_name);
      const midDiscount = (bm.typicalDiscountMinPct + bm.typicalDiscountMaxPct) / 2 / 100;
      negotiationSavingsAnnual += sub.amount_pln_monthly * 12 * midDiscount * 0.65;
    }

    if (sub.is_shadow_it) {
      shadowItCount += 1;
      shadowItMonthlyPln += sub.amount_pln_monthly;
      alerts.push({
        id: `alt_shadow_${sub.id}`,
        type: 'SHADOW_IT',
        severity: 'HIGH',
        title: `Shadow IT: ${sub.vendor_name}`,
        detail: `Wykryto na "${sub.payment_method}" bez centralnej akceptacji IT. Koszt: ${Math.round(sub.amount_pln_monthly)} PLN/mc.`,
        impactPlnAnnual: Math.round(sub.amount_pln_monthly * 12),
        targetTab: 'subscriptions',
      });
    }

    if (sub.invoice_status === 'BRAK_FAKTURY') {
      missingInvoicesCount += 1;
    }

    const notice = calculateNoticeWindow(sub.renewal_date, sub.notice_period_days);
    if (
      sub.auto_renew &&
      (notice.urgency === 'CRITICAL' ||
        notice.urgency === 'WARNING' ||
        (notice.urgency === 'EXPIRED_LOCKED' && notice.daysUntilRenewal >= 0))
    ) {
      upcomingTrapsCount += 1;
      if (notice.urgency === 'CRITICAL') {
        const timingText =
          notice.daysUntilNoticeCutoff === 0
            ? `dzisiaj (${notice.noticeCutoffDate})`
            : `za ${notice.daysUntilNoticeCutoff} dni (${notice.noticeCutoffDate})`;
        alerts.push({
          id: `alt_ren_${sub.id}`,
          type: 'RENEWAL_TRAP',
          severity: 'CRITICAL',
          title: `Pułapka auto-odnowienia: ${sub.vendor_name}`,
          detail: `Ostateczny termin wypowiedzenia ${timingText}. Potem blokada na kolejny rok.`,
          impactPlnAnnual: Math.round(sub.amount_pln_monthly * 12),
          targetTab: 'renewals',
        });
      } else if (notice.urgency === 'EXPIRED_LOCKED') {
        alerts.push({
          id: `alt_ren_${sub.id}`,
          type: 'RENEWAL_TRAP',
          severity: 'CRITICAL',
          title: `Przekroczony termin wypowiedzenia: ${sub.vendor_name}`,
          detail: `Okno wypowiedzenia minęło (${notice.noticeCutoffDate}), odnowienie ${notice.renewalDate}. Eskaluj natychmiast do opiekuna handlowego.`,
          impactPlnAnnual: Math.round(sub.amount_pln_monthly * 12),
          targetTab: 'renewals',
        });
      }
    }
  }

  // Category overlap detection
  const overlaps: Array<{
    category: string;
    vendors: string[];
    combinedMonthlyPln: number;
    estimatedConsolidationAnnualPln: number;
  }> = [];

  for (const [category, list] of byCategory.entries()) {
    if (list.length >= 2 && ['Projektowanie i UX', 'Zarządzanie Projektami', 'AI i LLM', 'CRM i Sprzedaż'].includes(category)) {
      const combinedMonthlyPln = Math.round(list.reduce((s, x) => s + x.amount_pln_monthly, 0));
      const sorted = [...list].sort((a, b) => a.amount_pln_monthly - b.amount_pln_monthly);
      const smallestSavingsAnnual = Math.round((sorted[0]?.amount_pln_monthly ?? 0) * 12);
      overlaps.push({
        category,
        vendors: list.map((x) => x.vendor_name),
        combinedMonthlyPln,
        estimatedConsolidationAnnualPln: smallestSavingsAnnual,
      });

      alerts.push({
        id: `alt_ovl_${category}`,
        type: 'OVERLAP',
        severity: 'MEDIUM',
        title: `Dublujące się narzędzia: ${category}`,
        detail: `Opłacacie równolegle ${list.map((x) => x.vendor_name).join(' + ')} (${combinedMonthlyPln.toLocaleString('pl-PL')} PLN/mc).`,
        impactPlnAnnual: smallestSavingsAnnual,
        targetTab: 'subscriptions',
      });
    }
  }

  const zombieMonthlyFromAssignments = zombieSeats.reduce((s, z) => s + z.seat_cost_pln, 0);
  if (zombieSeats.length > 0) {
    alerts.unshift({
      id: 'alt_zombie_total',
      type: 'ZOMBIE_LICENSES',
      severity: 'CRITICAL',
      title: `${zombieSeats.length} licencji zombie (w tym byli pracownicy)`,
      detail: `Natychmiast do odebrania jednym kliknięciem — odzyskasz ${Math.round(zombieMonthlyFromAssignments).toLocaleString('pl-PL')} PLN/mc i domkniesz audyt NIS2/RODO.`,
      impactPlnAnnual: Math.round(zombieMonthlyFromAssignments * 12),
      targetTab: 'people',
    });
  }

  if (missingInvoicesCount > 0) {
    alerts.push({
      id: 'alt_vat_missing',
      type: 'VAT_MISSING',
      severity: 'HIGH',
      title: `Brakuje ${missingInvoicesCount} faktur VAT-UE / Import Usług`,
      detail: `Wymagane przed zamknięciem miesiąca i wysyłką JPK_V7M do 25. dnia miesiąca.`,
      impactPlnAnnual: missingInvoicesCount * 450,
      targetTab: 'accounting',
    });
  }

  const unusedAnnual = Math.round(unusedSeatsSavingsMonthly * 12);
  const fxAnnual = Math.round(fxSpreadLossMonthly * 12);
  const negAnnual = Math.round(negotiationSavingsAnnual);
  const totalSavingsOpportunityAnnualPln = unusedAnnual + fxAnnual + negAnnual;

  const severityRank = { CRITICAL: 0, HIGH: 1, MEDIUM: 2 };
  alerts.sort((a, b) => severityRank[a.severity] - severityRank[b.severity] || b.impactPlnAnnual - a.impactPlnAnnual);

  const monthlyReclaimed = revokedSavingsRow?.monthly_reclaimed ?? 0;
  const effectiveHistory =
    history.length > 0
      ? history
      : monthlySpendPln > 0 || monthlyReclaimed > 0
        ? [
            {
              month_key: new Date().toISOString().slice(0, 7),
              total_pln: Math.round(monthlySpendPln),
              shadow_it_pln: Math.round(shadowItMonthlyPln),
              fx_loss_pln: Math.round(fxSpreadLossMonthly),
              reclaimed_pln: Math.round(monthlyReclaimed),
            },
          ]
        : [];

  res.json({
    kpis: {
      monthlySpendPln: Math.round(monthlySpendPln),
      annualRunRatePln: Math.round(monthlySpendPln * 12),
      spendPerEmployeePln: Math.round(monthlySpendPln / Math.max(1, org?.employee_count ?? 1)),
      activeSubscriptionsCount: subs.length,
      totalSavingsOpportunityAnnualPln,
      reclaimedAnnualPln: Math.round(monthlyReclaimed * 12),
      savingsBreakdown: {
        unusedSeatsAnnualPln: unusedAnnual,
        negotiationAnnualPln: negAnnual,
        fxSpreadAnnualPln: fxAnnual,
      },
      upcomingTrapsCount,
      zombieSeatsCount: zombieSeats.length,
      shadowItCount,
      shadowItMonthlyPln: Math.round(shadowItMonthlyPln),
      missingInvoicesCount,
    },
    byDepartment: Array.from(byDepartment.values()).sort((a, b) => b.monthlyPln - a.monthlyPln),
    byCurrency: Array.from(byCurrency.values()).sort((a, b) => b.monthlyPln - a.monthlyPln),
    overlaps,
    history: effectiveHistory,
    alerts: alerts.slice(0, 8),
  });
});
