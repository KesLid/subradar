import type { Request, Response, NextFunction } from 'express';
import { config } from '../config.js';
import { getDb } from '../db/database.js';
import { hashSessionToken } from '../services/security.js';

export type UserRole = 'ADMIN' | 'FINANCE' | 'IT_SECURITY' | 'VIEWER';

export interface AuthUser {
  id: string;
  orgId: string;
  email: string;
  fullName: string;
  role: UserRole;
  sessionId: string;
}

declare global {
  namespace Express {
    interface Request {
      authUser?: AuthUser;
    }
  }
}

export function getClientIp(req: Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.length > 0) {
    return forwarded.split(',')[0]?.trim() ?? req.ip ?? '';
  }
  return req.ip ?? '';
}

/**
 * CSRF defense-in-depth for cookie-authenticated state-changing requests:
 * Requires Origin/Referer match OR explicit X-SubRadar-CSRF header (cannot be set cross-origin without CORS preflight).
 */
export function csrfProtection(req: Request, res: Response, next: NextFunction): void {
  const safeMethods = new Set(['GET', 'HEAD', 'OPTIONS']);
  if (safeMethods.has(req.method)) {
    next();
    return;
  }

  const csrfHeader = req.headers['x-subradar-csrf'];
  const origin = req.headers.origin;
  const allowedOrigins = new Set([
    config.clientOrigin,
    `http://localhost:${config.port}`,
    `http://127.0.0.1:${config.port}`,
    'http://localhost:5173',
    'http://127.0.0.1:5173',
  ]);

  if (origin && !allowedOrigins.has(origin)) {
    res.status(403).json({
      error: 'Odrzucono żądanie z niedozwolonego źródła (ochrona CSRF).',
    });
    return;
  }

  // In non-browser API tests without Origin header, allow if header is present or no cookie is being used on public login/register
  if (!origin && !csrfHeader && req.cookies?.[config.sessionCookieName]) {
    res.status(403).json({
      error: 'Brak wymaganego nagłówka zabezpieczającego X-SubRadar-CSRF.',
    });
    return;
  }

  next();
}

export function requireAuth(req: Request, res: Response, next: NextFunction): void {
  const rawToken = req.cookies?.[config.sessionCookieName];
  if (!rawToken || typeof rawToken !== 'string') {
    res.status(401).json({ error: 'Wymagane uwierzytelnienie. Zaloguj się ponownie.' });
    return;
  }

  const tokenHash = hashSessionToken(rawToken);
  const db = getDb();
  const row = db
    .prepare(`
      SELECT
        s.id AS session_id,
        s.expires_at,
        s.revoked_at,
        u.id AS user_id,
        u.org_id,
        u.email,
        u.full_name,
        u.role
      FROM sessions s
      JOIN users u ON u.id = s.user_id
      WHERE s.token_hash = ?
    `)
    .get(tokenHash) as
    | {
        session_id: string;
        expires_at: string;
        revoked_at: string | null;
        user_id: string;
        org_id: string;
        email: string;
        full_name: string;
        role: UserRole;
      }
    | undefined;

  if (!row || row.revoked_at || new Date(row.expires_at).getTime() <= Date.now()) {
    res.clearCookie(config.sessionCookieName, { path: '/' });
    res.status(401).json({ error: 'Sesja wygasła lub została unieważniona.' });
    return;
  }

  req.authUser = {
    id: row.user_id,
    orgId: row.org_id,
    email: row.email,
    fullName: row.full_name,
    role: row.role,
    sessionId: row.session_id,
  };

  next();
}

export function requireRole(...allowedRoles: UserRole[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.authUser) {
      res.status(401).json({ error: 'Wymagane uwierzytelnienie.' });
      return;
    }
    if (!allowedRoles.includes(req.authUser.role)) {
      res.status(403).json({
        error: `Brak uprawnień. Wymagana rola: ${allowedRoles.join(' lub ')}.`,
      });
      return;
    }
    next();
  };
}
