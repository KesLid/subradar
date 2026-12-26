import fs from 'node:fs';
import path from 'node:path';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { config } from '../src/config.js';
import { closeDatabase, getDb, initDatabase } from '../src/db/database.js';
import { DEMO_ORG_ID, seedDemoWorkspaceIfEmpty } from '../src/db/seed.js';
import {
  calculateNoticeWindow,
  findVendorBenchmark,
  generateContractLetter,
  generateRenewalIcs,
} from '../src/services/benchmarks.js';
import { analyzeBankCsv, SAMPLE_POLISH_BANK_CSV } from '../src/services/csvDiscovery.js';
import {
  isValidIsoDate,
  sanitizeCsvCell,
  sanitizeIcsText,
  verifyPassword,
} from '../src/services/security.js';

describe('QA Regressions — Unit & Domain Edge Cases', () => {
  it('validates strict calendar dates and rejects non-existent dates like Feb 31', () => {
    expect(isValidIsoDate('2027-02-28')).toBe(true);
    expect(isValidIsoDate('2028-02-29')).toBe(true); // leap year
    expect(isValidIsoDate('2027-02-29')).toBe(false);
    expect(isValidIsoDate('2027-02-31')).toBe(false);
    expect(isValidIsoDate('2027-13-45')).toBe(false);
    expect(isValidIsoDate('2027-00-01')).toBe(false);
    expect(isValidIsoDate('not-a-date')).toBe(false);
  });

  it('escapes standalone CR, CRLF, LF, commas, and semicolons in ICS and adds DTEND', () => {
    const escaped = sanitizeIcsText('Vendor, Inc.; Test\rINJECTED:1\nLINE2');
    expect(escaped).not.toContain('\r');
    expect(escaped).not.toContain('\n');
    expect(escaped).toContain('\\,');
    expect(escaped).toContain('\\;');
    expect(escaped).toContain('\\n');

    const ics = generateRenewalIcs([
      {
        id: 'sub/1 2',
        vendorName: 'HubSpot; CRM',
        renewalDate: '2027-03-01',
        noticeCutoffDate: '2027-01-31',
        annualPln: 50000,
        ownerName: 'Anna, Nowak',
      },
    ]);
    expect(ics).toContain('UID:sub_1_2@subradar.pl');
    expect(ics).toContain('DTSTART;VALUE=DATE:20270131');
    expect(ics).toContain('DTEND;VALUE=DATE:20270201');
    expect(ics.endsWith('\r\n')).toBe(true);
  });

  it('neutralizes CSV formula injection including leading spaces and newlines', () => {
    expect(sanitizeCsvCell(' =1+1')).toBe(`"' =1+1"`);
    expect(sanitizeCsvCell('\n=SUM(A1:A2)')).toBe(`"'\n=SUM(A1:A2)"`);
    expect(sanitizeCsvCell('  +CMD')).toBe(`"'  +CMD"`);
    expect(sanitizeCsvCell('Regular text')).toBe(`"Regular text"`);
  });

  it('rejects malformed stored password hashes safely without throwing', () => {
    expect(verifyPassword('Secret2026!', 'scrypt$16384$8$1$salt$not-valid-hex')).toBe(false);
    expect(verifyPassword('Secret2026!', 'scrypt$16384$8$1$salt$abcd')).toBe(false);
  });

  it('matches known vendor aliases without false-positive substring matches on generic names', () => {
    expect(findVendorBenchmark('Atlassian Jira Cloud').vendorKey).toBe('atlassian');
    expect(findVendorBenchmark('Jira Software').vendorKey).toBe('atlassian');
    expect(findVendorBenchmark('ChatGPT Enterprise').vendorKey).toBe('openai');
    expect(findVendorBenchmark('AI').vendorKey).toBe('generic');
    expect(findVendorBenchmark('Cloud').vendorKey).toBe('generic');
    expect(findVendorBenchmark('Web').vendorKey).toBe('generic');
    expect(findVendorBenchmark('Team').vendorKey).toBe('generic');
  });

  it('handles invalid dates in calculateNoticeWindow and equal seats in PL cancellation letter', () => {
    const fixedNow = new Date('2026-12-26T00:00:00Z');
    const safe = calculateNoticeWindow('invalid-date', -5, fixedNow);
    expect(safe.renewalDate).toBe('2026-12-26');
    expect(safe.noticeCutoffDate).toBe('2026-12-26');

    const letter = generateContractLetter({
      companyName: 'Test Sp. z o.o.',
      companyNip: '5261040828',
      senderName: 'Jan Kowalski',
      senderEmail: 'jan@test.pl',
      vendorName: 'Linear Plus',
      renewalDate: '2027-03-01',
      noticeCutoffDate: '2027-02-01',
      seatsPurchased: 10,
      seatsActive: 10,
      annualSpendPln: 12000,
      currency: 'USD',
      targetDiscountPct: 20,
      mode: 'CANCEL_AUTO_RENEW',
      language: 'PL',
    });
    expect(letter.body).not.toContain('10 aktywnych licencji zamiast 10');
    expect(letter.body).toContain('10 aktywnych licencji');
  });

  it('parses mBank/ING/PKO BP CSV with preamble, quotes, NBSP, decimal commas, newest-first order, and malformed rows', () => {
    expect(analyzeBankCsv(SAMPLE_POLISH_BANK_CSV, []).bankFormat).toBe('mBank / ING / PKO BP (PL)');

    const polishCsv = [
      'Wyciąg z rachunku firmowego mBank',
      'Okres: 01.12.2026 - 31.12.2026',
      '',
      '#Data operacji;#Opis operacji;#Rachunek;#Kwota;#Waluta',
      '20.12.2026;"AWS EMEA SARL; LUXEMBOURG";PL001;"-1\u00A0250,50";EUR',
      '05.12.2026;"AWS EMEA SARL; LUXEMBOURG";PL001;"-900,00";EUR',
      '18.12.2026;"MIDJOURNEY INC";PL001;"N/A";USD',
      '19.12.2026;"FIGMA INC";PL001;"0,00";USD',
      '17.12.2026;"GOOGLE *CLOUD EMEA";PL001;"-300,00";EUR',
      '16.12.2026;"SLACK TECHNOLOGIES";PL001;"-100,00";EUR',
    ].join('\r\n');

    // Existing "Google Workspace" and "Pro Tool" must NOT falsely suppress Google Cloud or Slack Pro!
    const res = analyzeBankCsv(polishCsv, ['Google Workspace', 'Pro Tool']);
    expect(res.bankFormat).toBe('mBank / ING / PKO BP (PL)');
    expect(res.rowsParsed).toBe(6);
    // Midjourney ("N/A") and Figma ("0,00") must be ignored
    expect(res.saasTransactionsMatched).toBe(4);

    const aws = res.vendors.find((v) => v.vendorName === 'AWS EMEA SARL');
    expect(aws).toBeDefined();
    expect(aws?.occurrences).toBe(2);
    expect(aws?.lastDate).toBe('2026-12-20');
    // Must retain the LATEST charge (1250.50 EUR), not the older 900.00 EUR row!
    expect(aws?.originalAmount).toBe(1250.5);
    expect(aws?.currency).toBe('EUR');

    const gcp = res.vendors.find((v) => v.vendorName === 'Google Cloud EMEA');
    expect(gcp?.alreadyTracked).toBe(false);
    expect(gcp?.isShadowItCandidate).toBe(true);

    const slack = res.vendors.find((v) => v.vendorName === 'Slack Pro');
    expect(slack?.alreadyTracked).toBe(false);
    expect(slack?.isShadowItCandidate).toBe(true);
  });

  it('parses Revolut Business multi-currency and Revolut standard USD-only CSV accurately', () => {
    const revolutBusiness = [
      'Date started (UTC),Date completed (UTC),ID,Type,State,Description,Orig currency,Orig amount,Payment currency,Amount,Total amount',
      '2026-12-15 10:12:00,2026-12-15 10:15:00,tx1,CARD_PAYMENT,COMPLETED,MIRO.COM AMSTERDAM,EUR,-100.00,PLN,-445.00,-445.00',
      '2026-12-16 11:00:00,2026-12-16 11:01:00,tx2,CARD_PAYMENT,REVERTED,FIGMA SAN FRANCISCO,USD,-50.00,PLN,-210.00,-210.00',
    ].join('\n');

    const bizRes = analyzeBankCsv(revolutBusiness, []);
    expect(bizRes.bankFormat).toBe('Revolut Business');
    expect(bizRes.saasTransactionsMatched).toBe(1);
    const miro = bizRes.vendors.find((v) => v.vendorName === 'Miro Business');
    expect(miro?.currency).toBe('EUR');
    expect(miro?.originalAmount).toBe(100);
    expect(miro?.chargedPln).toBe(445);
    expect(miro?.nbpFairPln).toBe(428);
    expect(miro?.fxSpreadLossPln).toBe(17);

    // Standard single-currency USD Revolut export (no PLN settlement column)
    const revolutUsd = [
      'Type,Product,Started Date,Completed Date,Description,Amount,Fee,Currency,State,Balance',
      'CARD_PAYMENT,Current,2026-12-15 10:12:00,2026-12-15 10:15:00,OPENAI *CHATGPT,-200.00,0.00,USD,COMPLETED,5000.00',
    ].join('\n');

    const usdRes = analyzeBankCsv(revolutUsd, []);
    expect(usdRes.bankFormat).toBe('Revolut Business');
    const openai = usdRes.vendors.find((v) => v.vendorName === 'OpenAI ChatGPT Team');
    expect(openai?.currency).toBe('USD');
    expect(openai?.originalAmount).toBe(200);
    expect(openai?.chargedPln).toBe(796); // 200 * 3.98 NBP
    expect(openai?.fxSpreadLossPln).toBe(0);
  });

  it('handles empty / header-only CSV cleanly without crashing', () => {
    const empty = analyzeBankCsv('data;opis;kwota\n\n   \n', []);
    expect(empty.rowsParsed).toBe(0);
    expect(empty.vendors).toEqual([]);
  });
});

describe('QA Regressions — API, SQLite Transactions, Auth, Math & VAT-UE', () => {
  const app = createApp();

  beforeAll(() => {
    initDatabase(':memory:');
    seedDemoWorkspaceIfEmpty();
    // Idempotency check: calling seed again must be a clean no-op
    seedDemoWorkspaceIfEmpty();
  });

  afterAll(() => {
    closeDatabase();
  });

  it('returns 400 on malformed JSON and JSON 404 on unknown /api endpoints', async () => {
    const badJson = await request(app)
      .post('/api/auth/login')
      .set('Content-Type', 'application/json')
      .send('{"email": "broken');
    expect(badJson.status).toBe(400);
    expect(badJson.body.error).toContain('JSON');

    const notFound = await request(app).get('/api/does-not-exist');
    expect(notFound.status).toBe(404);
    expect(notFound.headers['content-type']).toContain('application/json');
    expect(notFound.body.error).toBeDefined();

    // SPA fallback route must return HTTP 200 HTML even when workspace is under a dot-directory (e.g. .gemini)
    const clientIndex = path.resolve(config.serverRoot, '..', 'client', 'dist', 'index.html');
    if (fs.existsSync(clientIndex)) {
      const spaRoute = await request(app).get('/subscriptions');
      expect(spaRoute.status).toBe(200);
      expect(spaRoute.headers['content-type']).toContain('text/html');
      expect(spaRoute.text.toLowerCase()).toContain('<!doctype html>');
    }
  });

  it('enforces CSRF Origin/Referer rules for localhost:4000, localhost:5173, and blocks untrusted origins', async () => {
    const ok4000 = await request(app)
      .post('/api/auth/demo')
      .set('Origin', 'http://localhost:4000')
      .send({ role: 'ADMIN' });
    expect(ok4000.status).toBe(200);

    const ok5173 = await request(app)
      .post('/api/auth/demo')
      .set('Origin', 'http://localhost:5173')
      .send({ role: 'ADMIN' });
    expect(ok5173.status).toBe(200);

    const evilOrigin = await request(app)
      .post('/api/auth/demo')
      .set('Origin', 'https://evil.example')
      .send({ role: 'ADMIN' });
    expect(evilOrigin.status).toBe(403);

    const nullOrigin = await request(app)
      .post('/api/auth/demo')
      .set('Origin', 'null')
      .send({ role: 'ADMIN' });
    expect(nullOrigin.status).toBe(403);

    const evilReferer = await request(app)
      .post('/api/auth/demo')
      .set('Referer', 'https://attacker.invalid/phish')
      .send({ role: 'ADMIN' });
    expect(evilReferer.status).toBe(403);

    const invalidDemoRole = await request(app)
      .post('/api/auth/demo')
      .set('X-SubRadar-CSRF', '1')
      .send({ role: 'SUPERADMIN' });
    expect(invalidDemoRole.status).toBe(400);
  });

  it('returns consistent organization fields, handles empty dashboard state, and synthesizes history once subscriptions exist', async () => {
    const agent = request.agent(app);

    const reg = await agent
      .post('/api/auth/register')
      .set('X-SubRadar-CSRF', '1')
      .send({
        companyName: 'FreshOrg Sp. z o.o.',
        nip: '526-104-08-28',
        industry: '',
        employeeCount: '40',
        fullName: 'Ewa Nowa',
        email: 'Ewa@FreshOrg.PL',
        password: 'FreshPassword2026!',
      });
    expect(reg.status).toBe(201);
    expect(reg.body.organization.employee_count).toBe(40);
    expect(reg.body.organization.employeeCount).toBe(40);
    expect(reg.body.organization.fx_spread_pct).toBe(3.8);
    expect(reg.body.organization.industry).toBe('Software House / IT');

    const me = await agent.get('/api/auth/me');
    expect(me.status).toBe(200);
    expect(me.body.organization.employee_count).toBe(40);
    expect(me.body.organization.employeeCount).toBe(40);

    // Empty dashboard state (0 subscriptions, 0 spend_history)
    const emptyDash = await agent.get('/api/dashboard/summary');
    expect(emptyDash.status).toBe(200);
    expect(emptyDash.body.kpis.monthlySpendPln).toBe(0);
    expect(emptyDash.body.kpis.activeSubscriptionsCount).toBe(0);
    expect(emptyDash.body.history).toEqual([]);

    // Reject invalid calendar date & seatsActive > seatsPurchased
    const badDate = await agent
      .post('/api/subscriptions')
      .set('X-SubRadar-CSRF', '1')
      .send({
        vendorName: 'BadDateApp',
        category: 'AI i LLM',
        department: 'Engineering',
        ownerName: 'Ewa Nowa',
        ownerEmail: 'ewa@freshorg.pl',
        billingCycle: 'MONTHLY',
        amountOriginal: 100,
        currency: 'USD',
        seatsPurchased: 5,
        seatsActive: 5,
        renewalDate: '2027-02-31',
      });
    expect(badDate.status).toBe(400);

    const badSeats = await agent
      .post('/api/subscriptions')
      .set('X-SubRadar-CSRF', '1')
      .send({
        vendorName: 'BadSeatsApp',
        category: 'AI i LLM',
        department: 'Engineering',
        ownerName: 'Ewa Nowa',
        ownerEmail: 'ewa@freshorg.pl',
        billingCycle: 'MONTHLY',
        amountOriginal: 100,
        currency: 'USD',
        seatsPurchased: 5,
        seatsActive: 8,
        renewalDate: '2027-03-01',
      });
    expect(badSeats.status).toBe(400);

    // Create valid subscription with EXPIRED_LOCKED cutoff (renewal in 5 days, notice period 30 days)
    const soon = new Date();
    soon.setUTCDate(soon.getUTCDate() + 5);
    const soonIso = soon.toISOString().slice(0, 10);

    const created = await agent
      .post('/api/subscriptions')
      .set('X-SubRadar-CSRF', '1')
      .send({
        vendorName: 'Linear Plus',
        category: 'Zarządzanie Projektami',
        department: 'Engineering',
        ownerName: 'Ewa Nowa',
        ownerEmail: 'ewa@freshorg.pl',
        billingCycle: 'MONTHLY',
        amountOriginal: 100,
        currency: 'USD',
        seatsPurchased: 10,
        seatsActive: 7,
        renewalDate: soonIso,
        noticePeriodDays: 30,
        autoRenew: true,
      });
    expect(created.status).toBe(201);
    const subId = created.body.subscription.id as string;

    // PATCH rejecting explicit seatsActive > seatsPurchased, but allowing right-sizing seatsPurchased alone
    const badPatchSeats = await agent
      .patch(`/api/subscriptions/${subId}`)
      .set('X-SubRadar-CSRF', '1')
      .send({ seatsActive: 15 });
    expect(badPatchSeats.status).toBe(400);

    const rightsize = await agent
      .patch(`/api/subscriptions/${subId}`)
      .set('X-SubRadar-CSRF', '1')
      .send({ seatsPurchased: 5, ownerName: 'Nowy Właściciel', department: 'Operations' });
    expect(rightsize.status).toBe(200);
    expect(rightsize.body.subscription.seats_purchased).toBe(5);
    expect(rightsize.body.subscription.seats_active).toBe(5);
    expect(rightsize.body.subscription.owner_name).toBe('Nowy Właściciel');
    expect(rightsize.body.subscription.department).toBe('Operations');

    // Dashboard now has 1 synthesized history entry + EXPIRED_LOCKED renewal trap alert!
    const dash = await agent.get('/api/dashboard/summary');
    expect(dash.status).toBe(200);
    expect(dash.body.history).toHaveLength(1);
    expect(dash.body.history[0].total_pln).toBe(398);
    expect(dash.body.kpis.upcomingTrapsCount).toBe(1);
    expect(dash.body.alerts.some((a: { type: string }) => a.type === 'RENEWAL_TRAP')).toBe(true);
  });

  it('excludes expired sessions from activeSessionsCount and revoke-all, and resets brute-force counter after lockout expiry', async () => {
    const agent = request.agent(app);
    const loginRes = await agent
      .post('/api/auth/login')
      .set('X-SubRadar-CSRF', '1')
      .send({ email: 'ewa@freshorg.pl', password: 'FreshPassword2026!' });
    expect(loginRes.status).toBe(200);
    const orgId = loginRes.body.user.orgId as string;
    const userId = loginRes.body.user.id as string;

    // Insert an expired session from earlier TODAY (previously miscounted due to 'T' > ' ' ASCII bug!)
    const db = getDb();
    const expiredTodayIso = new Date(Date.now() - 60_000).toISOString();
    db.prepare(`
      INSERT INTO sessions (id, user_id, org_id, token_hash, ip_address, user_agent, expires_at)
      VALUES ('ses_expired_today', ?, ?, 'deadbeef_expired_hash', '127.0.0.1', 'test', ?)
    `).run(userId, orgId, expiredTodayIso);

    const secOverview = await agent.get('/api/security/overview');
    expect(secOverview.status).toBe(200);
    // Should count ONLY active non-expired sessions (not ses_expired_today)
    const activeCountBefore = secOverview.body.activeSessionsCount as number;
    expect(activeCountBefore).toBe(2); // registration session + login session

    const revokeOthers = await agent
      .post('/api/security/sessions/revoke-all')
      .set('X-SubRadar-CSRF', '1');
    expect(revokeOthers.status).toBe(200);
    expect(revokeOthers.body.revokedCount).toBe(1); // Only the 1 other active session, NOT the expired one

    // Simulate expired lockout window -> next single wrong password must NOT immediately lock account again
    const pastLockout = new Date(Date.now() - 60_000).toISOString();
    db.prepare('UPDATE users SET failed_login_attempts = 5, locked_until = ? WHERE id = ?').run(
      pastLockout,
      userId
    );

    const wrongAfterCooldown = await request(app).post('/api/auth/login').send({
      email: 'ewa@freshorg.pl',
      password: 'WrongPassword123!',
    });
    expect(wrongAfterCooldown.status).toBe(401);

    const rightAfterOneWrong = await request(app).post('/api/auth/login').send({
      email: 'ewa@freshorg.pl',
      password: 'FreshPassword2026!',
    });
    expect(rightAfterOneWrong.status).toBe(200);
  });

  it('updates seats_purchased, seats_active, and amount_pln_monthly accurately on offboarding & single revoke, and stays idempotent', async () => {
    const admin = request.agent(app);
    await admin.post('/api/auth/demo').set('X-SubRadar-CSRF', '1').send({ role: 'ADMIN' });

    const db = getDb();
    const beforeCursor = db
      .prepare('SELECT seats_purchased, seats_active, amount_original, amount_pln_monthly FROM subscriptions WHERE id = ?')
      .get('sub_cursor') as {
        seats_purchased: number;
        seats_active: number;
        amount_original: number;
        amount_pln_monthly: number;
      };
    const beforeDash = await admin.get('/api/dashboard/summary');

    // Offboard emp_1 (Piotr Wójcik: 5 INACTIVE_ZOMBIE licenses, incl. sub_cursor)
    const off1 = await admin.post('/api/people/emp_1/offboard').set('X-SubRadar-CSRF', '1');
    expect(off1.status).toBe(200);
    expect(off1.body.revokedCount).toBe(5);

    const afterCursor = db
      .prepare('SELECT seats_purchased, seats_active, amount_original, amount_pln_monthly FROM subscriptions WHERE id = ?')
      .get('sub_cursor') as typeof beforeCursor;
    expect(afterCursor.seats_purchased).toBe(beforeCursor.seats_purchased - 1);
    // Zombie seat revoked -> seats_active stays unchanged
    expect(afterCursor.seats_active).toBe(beforeCursor.seats_active);
    // Spend MUST decrease proportionally!
    expect(afterCursor.amount_original).toBeLessThan(beforeCursor.amount_original);
    expect(afterCursor.amount_pln_monthly).toBeLessThan(beforeCursor.amount_pln_monthly);

    const afterDash = await admin.get('/api/dashboard/summary');
    expect(afterDash.body.kpis.monthlySpendPln).toBeLessThan(beforeDash.body.kpis.monthlySpendPln);

    // Second offboard call on emp_1 is idempotent
    const off1Again = await admin.post('/api/people/emp_1/offboard').set('X-SubRadar-CSRF', '1');
    expect(off1Again.status).toBe(200);
    expect(off1Again.body.revokedCount).toBe(0);
    expect(off1Again.body.reclaimedMonthlyPln).toBe(0);

    // Offboard emp_3 (Bartosz Szymański: holds ACTIVE Figma seat -> seats_active MUST decrement!)
    const beforeFigma = db
      .prepare('SELECT seats_purchased, seats_active, amount_pln_monthly FROM subscriptions WHERE id = ?')
      .get('sub_figma') as { seats_purchased: number; seats_active: number; amount_pln_monthly: number };

    const off3 = await admin.post('/api/people/emp_3/offboard').set('X-SubRadar-CSRF', '1');
    expect(off3.status).toBe(200);
    expect(off3.body.revokedCount).toBe(4);

    const afterFigma = db
      .prepare('SELECT seats_purchased, seats_active, amount_pln_monthly FROM subscriptions WHERE id = ?')
      .get('sub_figma') as typeof beforeFigma;
    expect(afterFigma.seats_purchased).toBe(beforeFigma.seats_purchased - 1);
    expect(afterFigma.seats_active).toBe(beforeFigma.seats_active - 1);
    expect(afterFigma.amount_pln_monthly).toBeLessThan(beforeFigma.amount_pln_monthly);

    // Revoking an already-revoked license returns 0 savings (never undefined / NaN)
    const revokedLic = db
      .prepare("SELECT id FROM license_assignments WHERE org_id = ? AND status = 'REVOKED' LIMIT 1")
      .get(DEMO_ORG_ID) as { id: string };
    const doubleRevoke = await admin
      .post(`/api/people/licenses/${revokedLic.id}/revoke`)
      .set('X-SubRadar-CSRF', '1');
    expect(doubleRevoke.status).toBe(200);
    expect(doubleRevoke.body.alreadyRevoked).toBe(true);
    expect(doubleRevoke.body.savedAnnualPln).toBe(0);
    expect(doubleRevoke.body.savedMonthlyPln).toBe(0);

    // Duplicate employee email in same org returns 409
    const dupEmp = await admin
      .post('/api/people')
      .set('X-SubRadar-CSRF', '1')
      .send({
        fullName: 'Duplicate Person',
        email: 'piotr.wojcik@techforge.pl',
        department: 'Engineering',
        jobTitle: 'Engineer',
      });
    expect(dupEmp.status).toBe(409);
  });

  it('computes VAT-UE reverse charge as 0 for domestic KSEF_PL_23 items and allows clearing ksefRef', async () => {
    const admin = request.agent(app);
    await admin.post('/api/auth/demo').set('X-SubRadar-CSRF', '1').send({ role: 'ADMIN' });

    const vatRes = await admin.get('/api/accounting/vat-report');
    expect(vatRes.status).toBe(200);

    const items = vatRes.body.items as Array<{
      id: string;
      vendor_name: string;
      vat_scheme: string;
      amount_pln_monthly: number;
      vatReverseChargePln: number;
      ksef_ref: string | null;
    }>;

    const fakturownia = items.find((i) => i.id === 'sub_fakturownia');
    expect(fakturownia?.vat_scheme).toBe('KSEF_PL_23');
    expect(fakturownia?.vatReverseChargePln).toBe(0);

    const aws = items.find((i) => i.id === 'sub_aws');
    expect(aws?.vat_scheme).toBe('IMPORT_USLUG_UE');
    expect(aws?.vatReverseChargePln).toBeGreaterThan(0);

    // CSV export must also emit 0 for KSEF_PL_23 reverse-charge VAT
    const csvRes = await admin.get('/api/accounting/export.csv');
    expect(csvRes.status).toBe(200);
    const fakturowniaLine = csvRes.text
      .split(/\r?\n/)
      .find((line) => line.includes('Fakturownia Max'));
    expect(fakturowniaLine).toBeDefined();
    expect(fakturowniaLine).toContain(';"0";"Przelew PLN"');

    // Patching invoiceStatus WITHOUT ksefRef preserves existing ksef_ref
    await admin
      .patch('/api/accounting/subscriptions/sub_fakturownia/invoice')
      .set('X-SubRadar-CSRF', '1')
      .send({ invoiceStatus: 'DO_ROZLICZENIA' });
    let afterKeep = await admin.get('/api/accounting/vat-report');
    expect(
      (afterKeep.body.items as typeof items).find((i) => i.id === 'sub_fakturownia')?.ksef_ref
    ).toBe('5261040828-20261201-A91F32C10B-E4');

    // Patching with ksefRef: null clears ksef_ref to null
    await admin
      .patch('/api/accounting/subscriptions/sub_fakturownia/invoice')
      .set('X-SubRadar-CSRF', '1')
      .send({ invoiceStatus: 'BRAK_FAKTURY', ksefRef: null });
    afterKeep = await admin.get('/api/accounting/vat-report');
    expect(
      (afterKeep.body.items as typeof items).find((i) => i.id === 'sub_fakturownia')?.ksef_ref
    ).toBeNull();
  });

  it('protects against duplicate CSV commits while allowing re-import of previously CANCELLED tools', async () => {
    const admin = request.agent(app);
    await admin.post('/api/auth/demo').set('X-SubRadar-CSRF', '1').send({ role: 'ADMIN' });

    const payload = {
      filename: 'mbank-dec.csv',
      bankFormat: 'mBank / ING / PKO BP (PL)',
      rowsParsed: 3,
      fxLossDetectedPln: 45,
      vendors: [
        {
          vendorName: 'Miro Business',
          category: 'Projektowanie i UX',
          department: 'Design',
          vendorCountry: 'Holandia',
          vatScheme: 'IMPORT_USLUG_UE',
          currency: 'EUR',
          originalAmount: 320,
          isShadowItCandidate: true,
        },
      ],
    };

    const firstCommit = await admin
      .post('/api/imports/commit')
      .set('X-SubRadar-CSRF', '1')
      .send(payload);
    expect(firstCommit.status).toBe(201);
    expect(firstCommit.body.addedCount).toBe(1);
    expect(firstCommit.body.skippedCount).toBe(0);

    // Repeating same commit skips duplicate
    const secondCommit = await admin
      .post('/api/imports/commit')
      .set('X-SubRadar-CSRF', '1')
      .send(payload);
    expect(secondCommit.status).toBe(201);
    expect(secondCommit.body.addedCount).toBe(0);
    expect(secondCommit.body.skippedCount).toBe(1);

    // Cancel Miro Business, then re-commit (simulating vendor still billing after cancellation!)
    const db = getDb();
    db.prepare(
      "UPDATE subscriptions SET status = 'CANCELLED' WHERE org_id = ? AND vendor_name = 'Miro Business'"
    ).run(DEMO_ORG_ID);

    const thirdCommit = await admin
      .post('/api/imports/commit')
      .set('X-SubRadar-CSRF', '1')
      .send(payload);
    expect(thirdCommit.status).toBe(201);
    expect(thirdCommit.body.addedCount).toBe(1);
  });
});
