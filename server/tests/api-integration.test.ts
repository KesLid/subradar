import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { closeDatabase, initDatabase } from '../src/db/database.js';
import { seedDemoWorkspaceIfEmpty } from '../src/db/seed.js';
import { SAMPLE_POLISH_BANK_CSV } from '../src/services/csvDiscovery.js';

describe('SubRadar API Security & End-to-End Integration', () => {
  const app = createApp();

  beforeAll(() => {
    initDatabase(':memory:');
    seedDemoWorkspaceIfEmpty();
  });

  afterAll(() => {
    closeDatabase();
  });

  it('returns security headers (Helmet CSP, no X-Powered-By) on /api/health', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(res.headers['x-powered-by']).toBeUndefined();
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['content-security-policy']).toContain("default-src 'self'");
  });

  it('rejects invalid Polish NIP and weak passwords on registration', async () => {
    const badNip = await request(app).post('/api/auth/register').send({
      companyName: 'BadNip Sp. z o.o.',
      nip: '1234567890',
      fullName: 'Jan Test',
      email: 'jan@badnip.pl',
      password: 'ValidPassword123',
    });
    expect(badNip.status).toBe(400);

    const weakPwd = await request(app).post('/api/auth/register').send({
      companyName: 'WeakPwd Sp. z o.o.',
      nip: '5261040828',
      fullName: 'Jan Test',
      email: 'jan@weak.pl',
      password: 'short',
    });
    expect(weakPwd.status).toBe(400);
  });

  it('enforces multi-tenant org isolation (zero IDOR) and CSRF header protection', async () => {
    const orgA = request.agent(app);
    const orgB = request.agent(app);

    const regA = await orgA
      .post('/api/auth/register')
      .set('X-SubRadar-CSRF', '1')
      .send({
        companyName: 'AlphaTech Sp. z o.o.',
        nip: '5261040828',
        fullName: 'Anna Alpha',
        email: 'anna@alphatech.pl',
        password: 'AlphaPassword2026!',
      });
    expect(regA.status).toBe(201);

    const regB = await orgB
      .post('/api/auth/register')
      .set('X-SubRadar-CSRF', '1')
      .send({
        companyName: 'BetaCorp Sp. z o.o.',
        nip: '5261040828',
        fullName: 'Bartek Beta',
        email: 'bartek@betacorp.pl',
        password: 'BetaPassword2026!',
      });
    expect(regB.status).toBe(201);

    // CSRF protection check: cookie-authenticated mutation without CSRF header or Origin must be 403
    const csrfBlocked = await orgA.post('/api/subscriptions').send({
      vendorName: 'BlockedByCsrf',
    });
    expect(csrfBlocked.status).toBe(403);

    // Org B creates a subscription (with malicious CSV formula payload to test export sanitization later)
    const created = await orgB
      .post('/api/subscriptions')
      .set('X-SubRadar-CSRF', '1')
      .send({
        vendorName: '=HYPERLINK("http://evil.invalid","SecretSaaS")',
        category: 'AI i LLM',
        department: 'Engineering',
        ownerName: 'Bartek Beta',
        ownerEmail: 'bartek@betacorp.pl',
        billingCycle: 'MONTHLY',
        amountOriginal: 500,
        currency: 'USD',
        seatsPurchased: 10,
        seatsActive: 8,
        renewalDate: '2027-03-01',
        noticePeriodDays: 30,
      });
    expect(created.status).toBe(201);
    const subId = created.body.subscription.id as string;

    // Org A tries to read/patch/delete Org B's subscription -> MUST fail (IDOR prevention)
    const idorPatch = await orgA
      .patch(`/api/subscriptions/${subId}`)
      .set('X-SubRadar-CSRF', '1')
      .send({ seatsPurchased: 1 });
    expect(idorPatch.status).toBe(404);

    const idorDel = await orgA
      .delete(`/api/subscriptions/${subId}`)
      .set('X-SubRadar-CSRF', '1');
    expect(idorDel.status).toBe(404);

    // Org B exports CSV -> malicious formula must be neutralized with leading single quote
    const csvRes = await orgB.get('/api/accounting/export.csv');
    expect(csvRes.status).toBe(200);
    expect(csvRes.text).toContain(`"'=HYPERLINK`);
  });

  it('enforces brute-force lockout after 5 failed login attempts', async () => {
    for (let i = 0; i < 5; i++) {
      const fail = await request(app).post('/api/auth/login').send({
        email: 'anna@alphatech.pl',
        password: 'WrongPassword999!',
      });
      expect(fail.status).toBe(401);
    }

    const locked = await request(app).post('/api/auth/login').send({
      email: 'anna@alphatech.pl',
      password: 'AlphaPassword2026!',
    });
    expect(locked.status).toBe(423);
  });

  it('enforces RBAC on Offboarding Kill-Switch and revokes session cleanly on logout', async () => {
    const financeAgent = request.agent(app);
    await financeAgent
      .post('/api/auth/demo')
      .set('X-SubRadar-CSRF', '1')
      .send({ role: 'FINANCE' });

    // FINANCE cannot execute IT Security offboarding kill-switch
    const forbidden = await financeAgent
      .post('/api/people/emp_1/offboard')
      .set('X-SubRadar-CSRF', '1');
    expect(forbidden.status).toBe(403);

    // ADMIN can execute offboarding kill-switch and reclaim zombie licenses
    const adminAgent = request.agent(app);
    await adminAgent
      .post('/api/auth/demo')
      .set('X-SubRadar-CSRF', '1')
      .send({ role: 'ADMIN' });

    const offboard = await adminAgent
      .post('/api/people/emp_1/offboard')
      .set('X-SubRadar-CSRF', '1');
    expect(offboard.status).toBe(200);
    expect(offboard.body.revokedCount).toBe(5);
    expect(offboard.body.reclaimedAnnualPln).toBeGreaterThan(5000);

    // Preview + Commit Polish Bank CSV
    const preview = await adminAgent
      .post('/api/imports/preview')
      .set('X-SubRadar-CSRF', '1')
      .send({ filename: 'test-mbank.csv', csvText: SAMPLE_POLISH_BANK_CSV });
    expect(preview.status).toBe(200);
    expect(preview.body.shadowItCount).toBeGreaterThan(0);

    // Logout must invalidate session token server-side
    const logoutRes = await adminAgent
      .post('/api/auth/logout')
      .set('X-SubRadar-CSRF', '1');
    expect(logoutRes.status).toBe(200);

    const afterLogout = await adminAgent.get('/api/auth/me');
    expect(afterLogout.status).toBe(401);
  });
});
