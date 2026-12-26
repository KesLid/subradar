import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { config, NBP_FX_RATES, SESSION_COOKIE_CLEAR_OPTIONS } from '../config.js';
import { getDb, purgeExpiredSessions, withTransaction } from '../db/database.js';
import { DEMO_ORG_ID, seedDemoWorkspaceIfEmpty } from '../db/seed.js';
import { getClientIp, requireAuth } from '../middleware/auth.js';
import { writeAuditLog } from '../services/audit.js';
import {
  generateSessionToken,
  hashPassword,
  hashSessionToken,
  newId,
  validatePolishNip,
  verifyPassword,
} from '../services/security.js';

export const authRouter = Router();

// Precomputed dummy scrypt hash used to equalize login timing when an email is not found
const DUMMY_PASSWORD_HASH = hashPassword('SubRadarTimingEqualizer2026!');

interface OrgDbRow {
  id: string;
  name: string;
  nip: string;
  industry: string;
  employee_count: number;
  fx_spread_pct: number;
  currency: string;
}

function formatOrganization(org: OrgDbRow) {
  return {
    id: org.id,
    name: org.name,
    nip: org.nip,
    industry: org.industry,
    employee_count: org.employee_count,
    employeeCount: org.employee_count,
    fx_spread_pct: org.fx_spread_pct,
    currency: org.currency,
  };
}

function getOrganizationById(orgId: string) {
  const db = getDb();
  const row = db
    .prepare(
      'SELECT id, name, nip, industry, employee_count, fx_spread_pct, currency FROM organizations WHERE id = ?'
    )
    .get(orgId) as OrgDbRow | undefined;
  return row ? formatOrganization(row) : null;
}

const optionalEmployeeCount = z.preprocess(
  (val) => {
    if (val === undefined || val === null || val === '') return undefined;
    if (typeof val === 'string' && val.trim() !== '') return Number(val);
    return val;
  },
  z
    .number({ message: 'Liczba pracowników musi być liczbą.' })
    .int('Liczba pracowników musi być liczbą całkowitą.')
    .min(1, 'Liczba pracowników musi wynosić co najmniej 1.')
    .max(50000, 'Liczba pracowników nie może przekraczać 50 000.')
    .default(25)
);

const optionalIndustry = z.preprocess(
  (val) => (typeof val === 'string' && val.trim() === '' ? undefined : val),
  z.string().trim().min(2, 'Branża musi mieć min. 2 znaki.').max(80).default('Software House / IT')
);

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 40,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => Boolean(process.env.VITEST),
  message: { error: 'Zbyt wiele prób logowania. Spróbuj ponownie za 15 minut.' },
});

const registerSchema = z.object({
  companyName: z.string().trim().min(2, 'Nazwa firmy musi mieć min. 2 znaki').max(120),
  nip: z
    .string()
    .trim()
    .transform((v) => v.replace(/[\s-]/g, ''))
    .refine(validatePolishNip, 'Nieprawidłowy numer NIP (błąd sumy kontrolnej).'),
  industry: optionalIndustry,
  employeeCount: optionalEmployeeCount,
  fullName: z.string().trim().min(2, 'Imię i nazwisko musi mieć min. 2 znaki').max(100),
  email: z.string().trim().email('Nieprawidłowy adres e-mail').toLowerCase(),
  password: z
    .string()
    .min(10, 'Hasło musi mieć minimum 10 znaków')
    .max(128)
    .regex(/[A-Z]/, 'Hasło musi zawierać wielką literę')
    .regex(/[0-9]/, 'Hasło musi zawierać cyfrę'),
});

const loginSchema = z.object({
  email: z.string().trim().email().toLowerCase(),
  password: z.string().min(1).max(128),
});

const demoSchema = z.object({
  role: z.enum(['ADMIN', 'FINANCE', 'IT_SECURITY']).default('ADMIN'),
});

function createSessionAndSetCookie(
  userId: string,
  orgId: string,
  ip: string,
  userAgent: string,
  res: import('express').Response
): string {
  const db = getDb();
  purgeExpiredSessions();
  const { rawToken, tokenHash } = generateSessionToken();
  const sessionId = newId('ses');
  const expiresAt = new Date(Date.now() + config.sessionTtlMs).toISOString();

  db.prepare(`
    INSERT INTO sessions (id, user_id, org_id, token_hash, ip_address, user_agent, expires_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(sessionId, userId, orgId, tokenHash, ip.slice(0, 64), userAgent.slice(0, 200), expiresAt);

  res.cookie(config.sessionCookieName, rawToken, {
    ...SESSION_COOKIE_CLEAR_OPTIONS,
    maxAge: config.sessionTtlMs,
  });

  return sessionId;
}

authRouter.post('/register', authLimiter, (req, res) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: parsed.error.issues[0]?.message ?? 'Nieprawidłowe dane rejestracji.',
      issues: parsed.error.issues,
    });
    return;
  }

  const data = parsed.data;
  const db = getDb();
  const orgId = newId('org');
  const userId = newId('usr');
  const ip = getClientIp(req);
  const ua = req.get('user-agent') ?? '';
  const passwordHash = hashPassword(data.password);

  try {
    const duplicate = withTransaction(() => {
      const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(data.email);
      if (existing) {
        return true;
      }

      db.prepare(`
        INSERT INTO organizations (id, name, nip, industry, employee_count)
        VALUES (?, ?, ?, ?, ?)
      `).run(orgId, data.companyName, data.nip, data.industry, data.employeeCount);

      db.prepare(`
        INSERT INTO users (id, org_id, email, full_name, password_hash, role, last_login_at)
        VALUES (?, ?, ?, ?, ?, 'ADMIN', datetime('now'))
      `).run(userId, orgId, data.email, data.fullName, passwordHash);

      createSessionAndSetCookie(userId, orgId, ip, ua, res);

      writeAuditLog({
        orgId,
        actorUserId: userId,
        actorEmail: data.email,
        action: 'USER_REGISTERED',
        resourceType: 'organization',
        resourceId: orgId,
        details: { companyName: data.companyName, nip: data.nip },
        ipAddress: ip,
        userAgent: ua,
        severity: 'SECURITY',
      });

      return false;
    });

    if (duplicate) {
      res.status(409).json({ error: 'Konto z tym adresem e-mail już istnieje.' });
      return;
    }
  } catch (err) {
    if (err instanceof Error && err.message.includes('UNIQUE constraint failed')) {
      res.status(409).json({ error: 'Konto z tym adresem e-mail już istnieje.' });
      return;
    }
    throw err;
  }

  res.status(201).json({
    user: {
      id: userId,
      orgId,
      email: data.email,
      fullName: data.fullName,
      role: 'ADMIN',
    },
    organization: getOrganizationById(orgId),
  });
});

authRouter.post('/login', authLimiter, (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Podaj poprawny adres e-mail i hasło.' });
    return;
  }

  const { email, password } = parsed.data;
  const db = getDb();
  const ip = getClientIp(req);
  const ua = req.get('user-agent') ?? '';

  const user = db
    .prepare(`
      SELECT id, org_id, email, full_name, password_hash, role, failed_login_attempts, locked_until
      FROM users WHERE email = ?
    `)
    .get(email) as
    | {
        id: string;
        org_id: string;
        email: string;
        full_name: string;
        password_hash: string;
        role: 'ADMIN' | 'FINANCE' | 'IT_SECURITY' | 'VIEWER';
        failed_login_attempts: number;
        locked_until: string | null;
      }
    | undefined;

  if (!user) {
    // Equalize scrypt verification time to mitigate email enumeration
    verifyPassword(password, DUMMY_PASSWORD_HASH);
    res.status(401).json({ error: 'Nieprawidłowy e-mail lub hasło.' });
    return;
  }

  const lockedUntilMs = user.locked_until ? new Date(user.locked_until).getTime() : 0;
  if (lockedUntilMs > Date.now()) {
    res.status(423).json({
      error: 'Konto zostało tymczasowo zablokowane po wielokrotnych błędnych próbach logowania.',
    });
    return;
  }

  const valid = verifyPassword(password, user.password_hash);
  if (!valid) {
    // If a prior lockout window has expired, start a fresh failure counter instead of re-locking on attempt 1
    const baseFailures = user.locked_until && lockedUntilMs <= Date.now() ? 0 : user.failed_login_attempts;
    const attempts = baseFailures + 1;
    const lockedUntil =
      attempts >= config.maxLoginFailures
        ? new Date(Date.now() + config.lockoutMinutes * 60_000).toISOString()
        : null;

    db.prepare(
      'UPDATE users SET failed_login_attempts = ?, locked_until = ? WHERE id = ?'
    ).run(attempts, lockedUntil, user.id);

    writeAuditLog({
      orgId: user.org_id,
      actorUserId: user.id,
      actorEmail: user.email,
      action: lockedUntil ? 'ACCOUNT_LOCKED_BRUTE_FORCE' : 'LOGIN_FAILED',
      resourceType: 'user',
      resourceId: user.id,
      details: { attempts },
      ipAddress: ip,
      userAgent: ua,
      severity: 'SECURITY',
    });

    res.status(401).json({ error: 'Nieprawidłowy e-mail lub hasło.' });
    return;
  }

  db.prepare(
    `UPDATE users SET failed_login_attempts = 0, locked_until = NULL, last_login_at = datetime('now') WHERE id = ?`
  ).run(user.id);

  createSessionAndSetCookie(user.id, user.org_id, ip, ua, res);

  writeAuditLog({
    orgId: user.org_id,
    actorUserId: user.id,
    actorEmail: user.email,
    action: 'LOGIN_SUCCESS',
    resourceType: 'session',
    resourceId: user.id,
    ipAddress: ip,
    userAgent: ua,
    severity: 'INFO',
  });

  res.json({
    user: {
      id: user.id,
      orgId: user.org_id,
      email: user.email,
      fullName: user.full_name,
      role: user.role,
    },
    organization: getOrganizationById(user.org_id),
  });
});

authRouter.post('/demo', (req, res) => {
  seedDemoWorkspaceIfEmpty();
  const parsed = demoSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    res.status(400).json({ error: 'Nieprawidłowa rola konta demo.' });
    return;
  }
  const role = parsed.data.role;

  const db = getDb();
  const user = db
    .prepare('SELECT id, org_id, email, full_name, role FROM users WHERE org_id = ? AND role = ? LIMIT 1')
    .get(DEMO_ORG_ID, role) as
    | { id: string; org_id: string; email: string; full_name: string; role: string }
    | undefined;

  if (!user) {
    res.status(500).json({ error: 'Nie udało się zainicjować środowiska demo.' });
    return;
  }

  const ip = getClientIp(req);
  const ua = req.get('user-agent') ?? '';
  createSessionAndSetCookie(user.id, user.org_id, ip, ua, res);

  writeAuditLog({
    orgId: user.org_id,
    actorUserId: user.id,
    actorEmail: user.email,
    action: 'DEMO_SESSION_STARTED',
    resourceType: 'session',
    resourceId: user.id,
    details: { role },
    ipAddress: ip,
    userAgent: ua,
    severity: 'INFO',
  });

  res.json({
    user: {
      id: user.id,
      orgId: user.org_id,
      email: user.email,
      fullName: user.full_name,
      role: user.role,
    },
    organization: getOrganizationById(user.org_id),
  });
});

authRouter.post('/logout', (req, res) => {
  const rawToken = req.cookies?.[config.sessionCookieName];
  if (typeof rawToken === 'string' && rawToken.length > 0) {
    const db = getDb();
    const tokenHash = hashSessionToken(rawToken);
    const sessionRow = db
      .prepare(`
        SELECT s.id, s.user_id, s.org_id, u.email
        FROM sessions s
        JOIN users u ON u.id = s.user_id
        WHERE s.token_hash = ? AND s.revoked_at IS NULL
      `)
      .get(tokenHash) as { id: string; user_id: string; org_id: string; email: string } | undefined;

    db.prepare(`UPDATE sessions SET revoked_at = datetime('now') WHERE token_hash = ?`).run(
      tokenHash
    );

    if (sessionRow) {
      writeAuditLog({
        orgId: sessionRow.org_id,
        actorUserId: sessionRow.user_id,
        actorEmail: sessionRow.email,
        action: 'LOGOUT',
        resourceType: 'session',
        resourceId: sessionRow.id,
        ipAddress: getClientIp(req),
        userAgent: req.get('user-agent') ?? '',
        severity: 'INFO',
      });
    }
  }
  res.clearCookie(config.sessionCookieName, SESSION_COOKIE_CLEAR_OPTIONS);
  res.json({ ok: true });
});

authRouter.get('/me', requireAuth, (req, res) => {
  res.json({
    user: req.authUser,
    organization: getOrganizationById(req.authUser!.orgId),
    fxRates: NBP_FX_RATES,
  });
});
