import { Router } from 'express';
import { z } from 'zod';
import { normalizeMonthlyPln } from '../config.js';
import { getDb } from '../db/database.js';
import { getClientIp, requireAuth, requireRole } from '../middleware/auth.js';
import { writeAuditLog } from '../services/audit.js';
import {
  calculateNoticeWindow,
  findVendorBenchmark,
  generateContractLetter,
  generateRenewalIcs,
} from '../services/benchmarks.js';
import { isValidIsoDate, newId } from '../services/security.js';

export const subscriptionsRouter = Router();
subscriptionsRouter.use(requireAuth);

const isoDateSchema = z
  .string()
  .trim()
  .refine(isValidIsoDate, 'Nieprawidłowa data odnowienia (wymagany poprawny kalendarzowy format RRRR-MM-DD).');

const createSubSchema = z
  .object({
    vendorName: z.string().trim().min(2, 'Nazwa dostawcy musi mieć min. 2 znaki.').max(120),
    category: z.string().trim().min(2, 'Kategoria musi mieć min. 2 znaki.').max(80),
    department: z.string().trim().min(2, 'Dział musi mieć min. 2 znaki.').max(60),
    ownerName: z.string().trim().min(2, 'Właściciel musi mieć min. 2 znaki.').max(100),
    ownerEmail: z.string().trim().email('Nieprawidłowy adres e-mail właściciela.').toLowerCase(),
    billingCycle: z.enum(['MONTHLY', 'QUARTERLY', 'ANNUAL']),
    amountOriginal: z.number().positive('Kwota subskrypcji musi być większa od 0.').max(10_000_000),
    currency: z.enum(['PLN', 'USD', 'EUR', 'GBP']),
    seatsPurchased: z.number().int().min(1, 'Liczba wykupionych licencji musi wynosić min. 1.').max(100_000),
    seatsActive: z.number().int().min(0, 'Liczba aktywnych licencji nie może być ujemna.').max(100_000),
    renewalDate: isoDateSchema,
    noticePeriodDays: z.number().int().min(0).max(365).default(30),
    autoRenew: z.boolean().default(true),
    isShadowIt: z.boolean().default(false),
    paymentMethod: z.string().trim().min(2).max(80).default('Karta firmowa PLN (spread FX)'),
    vendorCountry: z.string().trim().min(2).max(60).default('USA'),
    vatScheme: z.enum(['KSEF_PL_23', 'IMPORT_USLUG_UE', 'IMPORT_USLUG_NON_UE']).default('IMPORT_USLUG_NON_UE'),
    invoiceStatus: z.enum(['OK', 'BRAK_FAKTURY', 'DO_ROZLICZENIA']).default('DO_ROZLICZENIA'),
    contractNotes: z.string().max(1000).optional().default(''),
  })
  .refine((data) => data.seatsActive <= data.seatsPurchased, {
    message: 'Liczba aktywnych licencji nie może przekraczać liczby wykupionych licencji.',
    path: ['seatsActive'],
  });

const updateSubSchema = z.object({
  vendorName: z.string().trim().min(2).max(120).optional(),
  category: z.string().trim().min(2).max(80).optional(),
  department: z.string().trim().min(2).max(60).optional(),
  ownerName: z.string().trim().min(2).max(100).optional(),
  ownerEmail: z.string().trim().email('Nieprawidłowy adres e-mail właściciela.').toLowerCase().optional(),
  paymentMethod: z.string().trim().min(2).max(80).optional(),
  vendorCountry: z.string().trim().min(2).max(60).optional(),
  vatScheme: z.enum(['KSEF_PL_23', 'IMPORT_USLUG_UE', 'IMPORT_USLUG_NON_UE']).optional(),
  seatsPurchased: z.number().int().min(1).max(100_000).optional(),
  seatsActive: z.number().int().min(0).max(100_000).optional(),
  status: z.enum(['ACTIVE', 'AT_RISK', 'UNDER_REVIEW', 'CANCELLED']).optional(),
  autoRenew: z.boolean().optional(),
  isShadowIt: z.boolean().optional(),
  invoiceStatus: z.enum(['OK', 'BRAK_FAKTURY', 'DO_ROZLICZENIA']).optional(),
  ksefRef: z.string().trim().max(80).nullable().optional(),
  noticePeriodDays: z.number().int().min(0).max(365).optional(),
  renewalDate: isoDateSchema.optional(),
  contractNotes: z.string().max(1000).optional(),
  amountOriginal: z.number().positive('Kwota subskrypcji musi być większa od 0.').max(10_000_000).optional(),
  currency: z.enum(['PLN', 'USD', 'EUR', 'GBP']).optional(),
  billingCycle: z.enum(['MONTHLY', 'QUARTERLY', 'ANNUAL']).optional(),
});

const letterSchema = z.object({
  mode: z.enum(['NEGOTIATE', 'CANCEL_AUTO_RENEW']),
  language: z.enum(['PL', 'EN']).default('EN'),
  targetDiscountPct: z.number().min(5).max(50).optional(),
});

interface SubDbRow {
  id: string;
  org_id: string;
  vendor_name: string;
  category: string;
  department: string;
  owner_name: string;
  owner_email: string;
  billing_cycle: 'MONTHLY' | 'QUARTERLY' | 'ANNUAL';
  amount_original: number;
  currency: 'PLN' | 'USD' | 'EUR' | 'GBP';
  amount_pln_monthly: number;
  seats_purchased: number;
  seats_active: number;
  renewal_date: string;
  notice_period_days: number;
  auto_renew: number;
  status: string;
  is_shadow_it: number;
  payment_method: string;
  vendor_country: string;
  vat_scheme: string;
  invoice_status: string;
  ksef_ref: string | null;
  contract_notes: string;
}

function enrichSubscription(row: SubDbRow) {
  const notice = calculateNoticeWindow(row.renewal_date, row.notice_period_days);
  const benchmark = findVendorBenchmark(row.vendor_name);
  const utilizationPct =
    row.seats_purchased > 0
      ? Math.min(100, Math.round((row.seats_active / row.seats_purchased) * 100))
      : 100;
  return {
    ...row,
    auto_renew: Boolean(row.auto_renew),
    is_shadow_it: Boolean(row.is_shadow_it),
    utilizationPct,
    annualPln: Math.round(row.amount_pln_monthly * 12),
    notice,
    benchmark,
  };
}

subscriptionsRouter.get('/renewals/calendar.ics', (req, res) => {
  const db = getDb();
  const rows = db
    .prepare("SELECT * FROM subscriptions WHERE org_id = ? AND status != 'CANCELLED' AND auto_renew = 1")
    .all(req.authUser!.orgId) as unknown as SubDbRow[];

  const events = rows.map((r) => {
    const notice = calculateNoticeWindow(r.renewal_date, r.notice_period_days);
    return {
      id: r.id,
      vendorName: r.vendor_name,
      renewalDate: notice.renewalDate,
      noticeCutoffDate: notice.noticeCutoffDate,
      annualPln: r.amount_pln_monthly * 12,
      ownerName: r.owner_name,
    };
  });

  const ics = generateRenewalIcs(events);
  res.setHeader('Content-Type', 'text/calendar; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="subradar-terminy-wypowiedzen.ics"');
  res.send(ics);
});

subscriptionsRouter.get('/', (req, res) => {
  const db = getDb();
  const orgId = req.authUser!.orgId;
  const search = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';
  const department = typeof req.query.department === 'string' ? req.query.department : '';
  const status = typeof req.query.status === 'string' ? req.query.status : '';
  const shadowOnly = req.query.shadowOnly === 'true';

  const rows = db
    .prepare('SELECT * FROM subscriptions WHERE org_id = ? ORDER BY amount_pln_monthly DESC')
    .all(orgId) as unknown as SubDbRow[];

  const filtered = rows
    .filter((r) => {
      if (search && !`${r.vendor_name} ${r.category} ${r.owner_name} ${r.department}`.toLowerCase().includes(search)) {
        return false;
      }
      if (department && r.department !== department) return false;
      if (status && r.status !== status) return false;
      if (shadowOnly && !r.is_shadow_it) return false;
      return true;
    })
    .map(enrichSubscription);

  res.json({ subscriptions: filtered });
});

subscriptionsRouter.post('/', requireRole('ADMIN', 'FINANCE', 'IT_SECURITY'), (req, res) => {
  const parsed = createSubSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: parsed.error.issues[0]?.message ?? 'Nieprawidłowe dane subskrypcji.',
      issues: parsed.error.issues,
    });
    return;
  }

  const d = parsed.data;
  const db = getDb();
  const id = newId('sub');
  const monthlyPln = normalizeMonthlyPln(d.amountOriginal, d.currency, d.billingCycle);
  const activeClamped = Math.min(d.seatsActive, d.seatsPurchased);

  db.prepare(`
    INSERT INTO subscriptions (
      id, org_id, vendor_name, category, department, owner_name, owner_email,
      billing_cycle, amount_original, currency, amount_pln_monthly,
      seats_purchased, seats_active, renewal_date, notice_period_days,
      auto_renew, status, is_shadow_it, payment_method, vendor_country,
      vat_scheme, invoice_status, contract_notes
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'ACTIVE', ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    req.authUser!.orgId,
    d.vendorName,
    d.category,
    d.department,
    d.ownerName,
    d.ownerEmail,
    d.billingCycle,
    d.amountOriginal,
    d.currency,
    monthlyPln,
    d.seatsPurchased,
    activeClamped,
    d.renewalDate,
    d.noticePeriodDays,
    d.autoRenew ? 1 : 0,
    d.isShadowIt ? 1 : 0,
    d.paymentMethod,
    d.vendorCountry,
    d.vatScheme,
    d.invoiceStatus,
    d.contractNotes
  );

  writeAuditLog({
    orgId: req.authUser!.orgId,
    actorUserId: req.authUser!.id,
    actorEmail: req.authUser!.email,
    action: 'SUBSCRIPTION_CREATED',
    resourceType: 'subscription',
    resourceId: id,
    details: { vendorName: d.vendorName, monthlyPln },
    ipAddress: getClientIp(req),
    userAgent: req.get('user-agent') ?? '',
    severity: 'INFO',
  });

  const created = db
    .prepare('SELECT * FROM subscriptions WHERE id = ? AND org_id = ?')
    .get(id, req.authUser!.orgId) as unknown as SubDbRow;

  res.status(201).json({ subscription: enrichSubscription(created) });
});

subscriptionsRouter.patch('/:id', requireRole('ADMIN', 'FINANCE', 'IT_SECURITY'), (req, res) => {
  const parsed = updateSubSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Błędne dane aktualizacji.' });
    return;
  }

  const db = getDb();
  const existing = db
    .prepare('SELECT * FROM subscriptions WHERE id = ? AND org_id = ?')
    .get(String(req.params.id ?? ''), req.authUser!.orgId) as unknown as SubDbRow | undefined;

  if (!existing) {
    res.status(404).json({ error: 'Nie znaleziono subskrypcji w Twojej organizacji.' });
    return;
  }

  const u = parsed.data;
  const nextAmount = u.amountOriginal ?? existing.amount_original;
  const nextCurrency = u.currency ?? existing.currency;
  const nextCycle = u.billingCycle ?? existing.billing_cycle;
  const nextMonthlyPln = normalizeMonthlyPln(nextAmount, nextCurrency, nextCycle);
  const nextSeatsPurchased = u.seatsPurchased ?? existing.seats_purchased;

  if (u.seatsActive !== undefined && u.seatsActive > nextSeatsPurchased) {
    res.status(400).json({
      error: 'Liczba aktywnych licencji nie może przekraczać liczby wykupionych licencji.',
    });
    return;
  }

  const nextSeatsActive = Math.min(u.seatsActive ?? existing.seats_active, nextSeatsPurchased);
  const nextKsefRef =
    u.ksefRef === undefined ? existing.ksef_ref : u.ksefRef === '' ? null : u.ksefRef;

  db.prepare(`
    UPDATE subscriptions SET
      vendor_name = ?,
      category = ?,
      department = ?,
      owner_name = ?,
      owner_email = ?,
      payment_method = ?,
      vendor_country = ?,
      vat_scheme = ?,
      seats_purchased = ?,
      seats_active = ?,
      status = ?,
      auto_renew = ?,
      is_shadow_it = ?,
      invoice_status = ?,
      ksef_ref = ?,
      notice_period_days = ?,
      renewal_date = ?,
      contract_notes = ?,
      amount_original = ?,
      currency = ?,
      billing_cycle = ?,
      amount_pln_monthly = ?,
      updated_at = datetime('now')
    WHERE id = ? AND org_id = ?
  `).run(
    u.vendorName ?? existing.vendor_name,
    u.category ?? existing.category,
    u.department ?? existing.department,
    u.ownerName ?? existing.owner_name,
    u.ownerEmail ?? existing.owner_email,
    u.paymentMethod ?? existing.payment_method,
    u.vendorCountry ?? existing.vendor_country,
    u.vatScheme ?? existing.vat_scheme,
    nextSeatsPurchased,
    nextSeatsActive,
    u.status ?? existing.status,
    u.autoRenew !== undefined ? (u.autoRenew ? 1 : 0) : existing.auto_renew,
    u.isShadowIt !== undefined ? (u.isShadowIt ? 1 : 0) : existing.is_shadow_it,
    u.invoiceStatus ?? existing.invoice_status,
    nextKsefRef,
    u.noticePeriodDays ?? existing.notice_period_days,
    u.renewalDate ?? existing.renewal_date,
    u.contractNotes ?? existing.contract_notes,
    nextAmount,
    nextCurrency,
    nextCycle,
    nextMonthlyPln,
    existing.id,
    req.authUser!.orgId
  );

  writeAuditLog({
    orgId: req.authUser!.orgId,
    actorUserId: req.authUser!.id,
    actorEmail: req.authUser!.email,
    action: 'SUBSCRIPTION_UPDATED',
    resourceType: 'subscription',
    resourceId: existing.id,
    details: { vendor: existing.vendor_name, changes: u },
    ipAddress: getClientIp(req),
    userAgent: req.get('user-agent') ?? '',
    severity: 'INFO',
  });

  const updated = db
    .prepare('SELECT * FROM subscriptions WHERE id = ? AND org_id = ?')
    .get(existing.id, req.authUser!.orgId) as unknown as SubDbRow;

  res.json({ subscription: enrichSubscription(updated) });
});

subscriptionsRouter.delete('/:id', requireRole('ADMIN', 'FINANCE'), (req, res) => {
  const db = getDb();
  const existing = db
    .prepare('SELECT id, vendor_name FROM subscriptions WHERE id = ? AND org_id = ?')
    .get(String(req.params.id ?? ''), req.authUser!.orgId) as { id: string; vendor_name: string } | undefined;

  if (!existing) {
    res.status(404).json({ error: 'Nie znaleziono subskrypcji.' });
    return;
  }

  db.prepare('DELETE FROM subscriptions WHERE id = ? AND org_id = ?').run(
    existing.id,
    req.authUser!.orgId
  );

  writeAuditLog({
    orgId: req.authUser!.orgId,
    actorUserId: req.authUser!.id,
    actorEmail: req.authUser!.email,
    action: 'SUBSCRIPTION_DELETED',
    resourceType: 'subscription',
    resourceId: existing.id,
    details: { vendor: existing.vendor_name },
    ipAddress: getClientIp(req),
    userAgent: req.get('user-agent') ?? '',
    severity: 'WARN',
  });

  res.json({ ok: true });
});

subscriptionsRouter.post('/:id/letter', (req, res) => {
  const parsed = letterSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Nieprawidłowe parametry generatora pisma.' });
    return;
  }

  const db = getDb();
  const sub = db
    .prepare('SELECT * FROM subscriptions WHERE id = ? AND org_id = ?')
    .get(String(req.params.id ?? ''), req.authUser!.orgId) as unknown as SubDbRow | undefined;

  if (!sub) {
    res.status(404).json({ error: 'Nie znaleziono subskrypcji.' });
    return;
  }

  const org = db
    .prepare('SELECT name, nip FROM organizations WHERE id = ?')
    .get(req.authUser!.orgId) as { name: string; nip: string } | undefined;

  if (!org) {
    res.status(404).json({ error: 'Nie znaleziono danych organizacji.' });
    return;
  }

  const notice = calculateNoticeWindow(sub.renewal_date, sub.notice_period_days);
  const bm = findVendorBenchmark(sub.vendor_name);
  const targetDiscount =
    parsed.data.targetDiscountPct ??
    Math.round((bm.typicalDiscountMinPct + bm.typicalDiscountMaxPct) / 2);

  const letter = generateContractLetter({
    companyName: org.name,
    companyNip: org.nip,
    senderName: req.authUser!.fullName,
    senderEmail: req.authUser!.email,
    vendorName: sub.vendor_name,
    renewalDate: notice.renewalDate,
    noticeCutoffDate: notice.noticeCutoffDate,
    seatsPurchased: sub.seats_purchased,
    seatsActive: sub.seats_active,
    annualSpendPln: sub.amount_pln_monthly * 12,
    currency: sub.currency,
    targetDiscountPct: targetDiscount,
    mode: parsed.data.mode,
    language: parsed.data.language,
  });

  writeAuditLog({
    orgId: req.authUser!.orgId,
    actorUserId: req.authUser!.id,
    actorEmail: req.authUser!.email,
    action: parsed.data.mode === 'CANCEL_AUTO_RENEW' ? 'CANCELLATION_NOTICE_GENERATED' : 'NEGOTIATION_LETTER_GENERATED',
    resourceType: 'subscription',
    resourceId: sub.id,
    details: { vendor: sub.vendor_name, language: parsed.data.language, targetDiscount },
    ipAddress: getClientIp(req),
    userAgent: req.get('user-agent') ?? '',
    severity: 'INFO',
  });

  res.json({
    ...letter,
    benchmark: bm,
    notice,
  });
});
