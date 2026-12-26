import { Router } from 'express';
import { z } from 'zod';
import { config, normalizeMonthlyPln } from '../config.js';
import { getDb, withTransaction } from '../db/database.js';
import { getClientIp, requireAuth, requireRole } from '../middleware/auth.js';
import { writeAuditLog } from '../services/audit.js';
import { analyzeBankCsv, SAMPLE_POLISH_BANK_CSV } from '../services/csvDiscovery.js';
import { newId } from '../services/security.js';

export const importsRouter = Router();
importsRouter.use(requireAuth);

const previewSchema = z.object({
  filename: z.string().trim().min(1).max(160).default('wyciag-bankowy.csv'),
  csvText: z
    .string()
    .min(10, 'Plik CSV jest pusty lub zbyt krótki.')
    .max(config.maxCsvUploadBytes, 'Przekroczono maksymalny rozmiar pliku CSV (5 MB).'),
});

const commitSchema = z.object({
  filename: z.string().trim().min(1).max(160),
  bankFormat: z.string().trim().min(1).max(100),
  rowsParsed: z.number().int().min(0),
  fxLossDetectedPln: z.number().min(0).default(0),
  vendors: z
    .array(
      z.object({
        vendorName: z.string().trim().min(2).max(120),
        category: z.string().trim().min(2).max(80),
        department: z.string().trim().min(2).max(60),
        vendorCountry: z.string().trim().min(2).max(60),
        vatScheme: z.enum(['KSEF_PL_23', 'IMPORT_USLUG_UE', 'IMPORT_USLUG_NON_UE']),
        currency: z.enum(['PLN', 'USD', 'EUR', 'GBP']),
        originalAmount: z.number().positive(),
        isShadowItCandidate: z.boolean(),
      })
    )
    .min(1),
});

importsRouter.get('/sample-csv', (_req, res) => {
  res.json({
    filename: 'mBank-wyciag-karty-firmowe-2026-12.csv',
    csvText: SAMPLE_POLISH_BANK_CSV,
  });
});

importsRouter.post('/preview', (req, res) => {
  const parsed = previewSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Nieprawidłowy plik CSV.' });
    return;
  }

  const db = getDb();
  const existing = db
    .prepare("SELECT vendor_name FROM subscriptions WHERE org_id = ? AND status != 'CANCELLED'")
    .all(req.authUser!.orgId) as Array<{ vendor_name: string }>;

  const result = analyzeBankCsv(
    parsed.data.csvText,
    existing.map((e) => e.vendor_name)
  );

  res.json({
    filename: parsed.data.filename,
    ...result,
  });
});

importsRouter.post('/commit', requireRole('ADMIN', 'FINANCE', 'IT_SECURITY'), (req, res) => {
  const parsed = commitSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Błędne dane importu.' });
    return;
  }

  const d = parsed.data;
  const db = getDb();
  const orgId = req.authUser!.orgId;

  const renewal = new Date();
  renewal.setUTCDate(renewal.getUTCDate() + 30);
  const renewalIso = renewal.toISOString().slice(0, 10);

  const { importId, addedCount, shadowCount, skippedCount } = withTransaction(() => {
    const insertSub = db.prepare(`
      INSERT INTO subscriptions (
        id, org_id, vendor_name, category, department, owner_name, owner_email,
        billing_cycle, amount_original, currency, amount_pln_monthly,
        seats_purchased, seats_active, renewal_date, notice_period_days,
        auto_renew, status, is_shadow_it, payment_method, vendor_country,
        vat_scheme, invoice_status, contract_notes
      ) VALUES (?, ?, ?, ?, ?, ?, ?, 'MONTHLY', ?, ?, ?, 5, 3, ?, 14, 1, 'UNDER_REVIEW', ?, ?, ?, ?, 'BRAK_FAKTURY', ?)
    `);

    const existsStmt = db.prepare(
      "SELECT id FROM subscriptions WHERE org_id = ? AND LOWER(vendor_name) = LOWER(?) AND status != 'CANCELLED'"
    );

    let added = 0;
    let shadow = 0;
    let skipped = 0;

    for (const v of d.vendors) {
      const exists = existsStmt.get(orgId, v.vendorName);
      if (exists) {
        skipped++;
        continue;
      }

      insertSub.run(
        newId('sub'),
        orgId,
        v.vendorName,
        v.category,
        v.department,
        req.authUser!.fullName,
        req.authUser!.email,
        v.originalAmount,
        v.currency,
        normalizeMonthlyPln(v.originalAmount, v.currency, 'MONTHLY'),
        renewalIso,
        v.isShadowItCandidate ? 1 : 0,
        v.currency === 'PLN' ? 'Karta firmowa PLN' : 'Karta firmowa PLN (spread FX)',
        v.vendorCountry,
        v.vatScheme,
        `Zaimportowano automatycznie z pliku ${d.filename} (${d.bankFormat}). Wymaga przypisania właściciela i weryfikacji faktury.`
      );
      added++;
      if (v.isShadowItCandidate) shadow++;
    }

    const newImportId = newId('imp');
    db.prepare(`
      INSERT INTO bank_imports (
        id, org_id, filename, bank_format, rows_parsed,
        vendors_matched, shadow_it_detected, fx_loss_detected_pln, imported_by
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      newImportId,
      orgId,
      d.filename,
      d.bankFormat,
      d.rowsParsed,
      added,
      shadow,
      d.fxLossDetectedPln,
      req.authUser!.email
    );

    writeAuditLog({
      orgId,
      actorUserId: req.authUser!.id,
      actorEmail: req.authUser!.email,
      action: 'BANK_CSV_IMPORTED',
      resourceType: 'bank_import',
      resourceId: newImportId,
      details: {
        filename: d.filename,
        addedCount: added,
        skippedCount: skipped,
        shadowCount: shadow,
        fxLossDetectedPln: d.fxLossDetectedPln,
      },
      ipAddress: getClientIp(req),
      userAgent: req.get('user-agent') ?? '',
      severity: shadow > 0 ? 'WARN' : 'INFO',
    });

    return { importId: newImportId, addedCount: added, shadowCount: shadow, skippedCount: skipped };
  });

  res.status(201).json({
    ok: true,
    importId,
    addedCount,
    skippedCount,
    shadowCount,
  });
});

importsRouter.get('/history', (req, res) => {
  const db = getDb();
  const history = db
    .prepare('SELECT * FROM bank_imports WHERE org_id = ? ORDER BY created_at DESC, rowid DESC LIMIT 20')
    .all(req.authUser!.orgId);
  res.json({ history });
});
