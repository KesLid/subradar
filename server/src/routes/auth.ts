import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { config, NBP_FX_RATES } from '../config.js';
import { getDb } from '../db/database.js';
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
  industry: z.string().trim().min(2).max(80).default('Software House / IT'),
  employeeCount: z.number().int().min(1).max(50000).default(25),
  fullName: z.string().trim().min(2).max(100),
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
  const { rawToken, tokenHash } = generateSessionToken();
  const sessionId = newId('ses');
  const expiresAt = new Date(Date.now() + config.sessionTtlMs).toISOString();

  db.prepare(`
    INSERT INTO sessions (id, user_id, org_id, token_hash, ip_address, user_agent, expires_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(sessionId, userId, orgId, tokenHash, ip.slice(0, 64), userAgent.slice(0, 200), expiresAt);

  res.cookie(config.sessionCookieName, rawToken, {
    httpOnly: true,
    sameSite: 'lax',
    secure: config.cookieSecure,
    maxAge: config.sessionTtlMs,
    path: '/',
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
  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(data.email);
  if (existing) {
    res.status(409).json({ error: 'Konto z tym adresem e-mail już istnieje.' });
    return;
  }

  const orgId = newId('org');
  const userId = newId('usr');
  const ip = getClientIp(req);
  const ua = req.get('user-agent') ?? '';

  db.prepare(`
    INSERT INTO organizations (id, name, nip, industry, employee_count)
    VALUES (?, ?, ?, ?, ?)
  `).run(orgId, data.companyName, data.nip, data.industry, data.employeeCount);

  db.prepare(`
    INSERT INTO users (id, org_id, email, full_name, password_hash, role, last_login_at)
    VALUES (?, ?, ?, ?, ?, 'ADMIN', datetime('now'))
  `).run(userId, orgId, data.email, data.fullName, hashPassword(data.password));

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

  res.status(201).json({
    user: {
      id: userId,
      orgId,
      email: data.email,
      fullName: data.fullName,
      role: 'ADMIN',
    },
    organization: {
      id: orgId,
      name: data.companyName,
      nip: data.nip,
      industry: data.industry,
      employeeCount: data.employeeCount,
    },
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
    res.status(401).json({ error: 'Nieprawidłowy e-mail lub hasło.' });
    return;
  }

  if (user.locked_until && new Date(user.locked_until).getTime() > Date.now()) {
    res.status(423).json({
      error: 'Konto zostało tymczasowo zablokowane po wielokrotnych błędnych próbach logowania.',
    });
    return;
  }

  const valid = verifyPassword(password, user.password_hash);
  if (!valid) {
    const attempts = user.failed_login_attempts + 1;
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

  const org = db
    .prepare('SELECT id, name, nip, industry, employee_count, fx_spread_pct FROM organizations WHERE id = ?')
    .get(user.org_id);

  res.json({
    user: {
      id: user.id,
      orgId: user.org_id,
      email: user.email,
      fullName: user.full_name,
      role: user.role,
    },
    organization: org,
  });
});

authRouter.post('/demo', (req, res) => {
  seedDemoWorkspaceIfEmpty();
  const parsed = demoSchema.safeParse(req.body ?? {});
  const role = parsed.success ? parsed.data.role : 'ADMIN';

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

  const org = db
    .prepare('SELECT id, name, nip, industry, employee_count, fx_spread_pct FROM organizations WHERE id = ?')
    .get(user.org_id);

  res.json({
    user: {
      id: user.id,
      orgId: user.org_id,
      email: user.email,
      fullName: user.full_name,
      role: user.role,
    },
    organization: org,
  });
});

authRouter.post('/logout', (req, res) => {
  const rawToken = req.cookies?.[config.sessionCookieName];
  if (typeof rawToken === 'string' && rawToken.length > 0) {
    const db = getDb();
    const tokenHash = hashSessionToken(rawToken);
    db.prepare(`UPDATE sessions SET revoked_at = datetime('now') WHERE token_hash = ?`).run(
      tokenHash
    );
  }
  res.clearCookie(config.sessionCookieName, { path: '/' });
  res.json({ ok: true });
});

authRouter.get('/me', requireAuth, (req, res) => {
  const db = getDb();
  const org = db
    .prepare(
      'SELECT id, name, nip, industry, employee_count, fx_spread_pct, currency FROM organizations WHERE id = ?'
    )
    .get(req.authUser!.orgId);

  res.json({
    user: req.authUser,
    organization: org,
    fxRates: NBP_FX_RATES,
  });
});
