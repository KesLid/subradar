import { Router } from 'express';
import { z } from 'zod';
import { NBP_FX_RATES } from '../config.js';
import { getDb } from '../db/database.js';
import { getClientIp, requireAuth, requireRole } from '../middleware/auth.js';
import { writeAuditLog } from '../services/audit.js';
import { sanitizeCsvCell } from '../services/security.js';

export const accountingRouter = Router();
accountingRouter.use(requireAuth);

const invoicePatchSchema = z.object({
  invoiceStatus: z.enum(['OK', 'BRAK_FAKTURY', 'DO_ROZLICZENIA']),
  ksefRef: z.string().trim().max(80).nullable().optional(),
});

interface AccSubRow {
  id: string;
  vendor_name: string;
  category: string;
  department: string;
  owner_name: string;
  owner_email: string;
  billing_cycle: string;
  amount_original: number;
  currency: string;
  amount_pln_monthly: number;
  payment_method: string;
  vendor_country: string;
  vat_scheme: string;
  invoice_status: string;
  ksef_ref: string | null;
}

accountingRouter.get('/vat-report', (req, res) => {
  const db = getDb();
  const orgId = req.authUser!.orgId;

  const org = db
    .prepare('SELECT name, nip, fx_spread_pct FROM organizations WHERE id = ?')
    .get(orgId) as { name: string; nip: string; fx_spread_pct: number };

  const rows = db
    .prepare("SELECT * FROM subscriptions WHERE org_id = ? AND status != 'CANCELLED' ORDER BY CASE invoice_status WHEN 'BRAK_FAKTURY' THEN 0 WHEN 'DO_ROZLICZENIA' THEN 1 ELSE 2 END, amount_pln_monthly DESC")
    .all(orgId) as unknown as AccSubRow[];

  const enriched = rows.map((r) => {
    const nbpRate = NBP_FX_RATES[r.currency] ?? 1;
    const isCardFxSpread = r.currency !== 'PLN' && r.payment_method.toLowerCase().includes('pln');
    const estimatedMonthlyFxLossPln = isCardFxSpread
      ? Math.round(r.amount_pln_monthly * ((org?.fx_spread_pct ?? 3.8) / 100) * 100) / 100
      : 0;
    const vatReverseChargePln =
      r.vat_scheme === 'KSEF_PL_23'
        ? 0
        : Math.round(r.amount_pln_monthly * 0.23 * 100) / 100;

    return {
      ...r,
      nbpRate,
      estimatedMonthlyFxLossPln,
      vatReverseChargePln,
    };
  });

  const missingCount = enriched.filter((r) => r.invoice_status === 'BRAK_FAKTURY').length;
  const pendingCount = enriched.filter((r) => r.invoice_status === 'DO_ROZLICZENIA').length;
  const importUslugMonthlyPln = Math.round(
    enriched
      .filter((r) => r.vat_scheme !== 'KSEF_PL_23')
      .reduce((s, r) => s + r.amount_pln_monthly, 0)
  );
  const rawTotalMonthlyFxLossPln = enriched.reduce(
    (s, r) => s + r.estimatedMonthlyFxLossPln,
    0
  );
  const totalMonthlyFxLossPln = Math.round(rawTotalMonthlyFxLossPln);

  res.json({
    organization: org,
    fxRates: NBP_FX_RATES,
    summary: {
      totalItems: enriched.length,
      missingInvoicesCount: missingCount,
      pendingSettlementCount: pendingCount,
      importUslugMonthlyPln,
      vatReverseChargeMonthlyPln: Math.round(importUslugMonthlyPln * 0.23),
      totalMonthlyFxLossPln,
      totalAnnualFxLossPln: Math.round(rawTotalMonthlyFxLossPln * 12),
    },
    items: enriched,
  });
});

accountingRouter.patch(
  '/subscriptions/:id/invoice',
  requireRole('ADMIN', 'FINANCE'),
  (req, res) => {
    const parsed = invoicePatchSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Nieprawidłowy status faktury lub numer KSeF.' });
      return;
    }

    const db = getDb();
    const orgId = req.authUser!.orgId;
    const existing = db
      .prepare('SELECT id, vendor_name, ksef_ref FROM subscriptions WHERE id = ? AND org_id = ?')
      .get(String(req.params.id ?? ''), orgId) as
      | { id: string; vendor_name: string; ksef_ref: string | null }
      | undefined;

    if (!existing) {
      res.status(404).json({ error: 'Nie znaleziono subskrypcji.' });
      return;
    }

    const nextKsefRef =
      parsed.data.ksefRef === undefined
        ? existing.ksef_ref
        : parsed.data.ksefRef === null || parsed.data.ksefRef === ''
          ? null
          : parsed.data.ksefRef;

    db.prepare(`
      UPDATE subscriptions
      SET invoice_status = ?, ksef_ref = ?, updated_at = datetime('now')
      WHERE id = ? AND org_id = ?
    `).run(parsed.data.invoiceStatus, nextKsefRef, existing.id, orgId);

    writeAuditLog({
      orgId,
      actorUserId: req.authUser!.id,
      actorEmail: req.authUser!.email,
      action: 'INVOICE_STATUS_UPDATED',
      resourceType: 'accounting',
      resourceId: existing.id,
      details: {
        vendor: existing.vendor_name,
        invoiceStatus: parsed.data.invoiceStatus,
        ksefRef: nextKsefRef,
      },
      ipAddress: getClientIp(req),
      userAgent: req.get('user-agent') ?? '',
      severity: 'INFO',
    });

    res.json({ ok: true });
  }
);

accountingRouter.get('/export.csv', (req, res) => {
  const db = getDb();
  const orgId = req.authUser!.orgId;

  const rows = db
    .prepare("SELECT * FROM subscriptions WHERE org_id = ? AND status != 'CANCELLED' ORDER BY vendor_name ASC")
    .all(orgId) as unknown as AccSubRow[];

  const headers = [
    'Dostawca',
    'Kraj',
    'Schemat_VAT',
    'Status_Faktury',
    'Numer_KSeF',
    'Dzial',
    'Wlasciciel',
    'Email_Wlasciciela',
    'Cykl',
    'Kwota_Waluta',
    'Waluta',
    'Kurs_NBP',
    'Koszt_Miesieczny_PLN',
    'VAT_23_Import_Uslug_PLN',
    'Metoda_Platnosci',
  ];

  const lines = [headers.map(sanitizeCsvCell).join(';')];
  for (const r of rows) {
    const rate = NBP_FX_RATES[r.currency] ?? 1;
    const vat =
      r.vat_scheme === 'KSEF_PL_23'
        ? 0
        : Math.round(r.amount_pln_monthly * 0.23 * 100) / 100;
    lines.push(
      [
        r.vendor_name,
        r.vendor_country,
        r.vat_scheme,
        r.invoice_status,
        r.ksef_ref ?? '',
        r.department,
        r.owner_name,
        r.owner_email,
        r.billing_cycle,
        r.amount_original,
        r.currency,
        rate,
        r.amount_pln_monthly,
        vat,
        r.payment_method,
      ]
        .map(sanitizeCsvCell)
        .join(';')
    );
  }

  writeAuditLog({
    orgId,
    actorUserId: req.authUser!.id,
    actorEmail: req.authUser!.email,
    action: 'ACCOUNTING_CSV_EXPORTED',
    resourceType: 'accounting',
    details: { rowsExported: rows.length },
    ipAddress: getClientIp(req),
    userAgent: req.get('user-agent') ?? '',
    severity: 'INFO',
  });

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="subradar-paczka-ksiegowa-vat-ue.csv"');
  res.send(`\uFEFF${lines.join('\r\n')}`);
});
