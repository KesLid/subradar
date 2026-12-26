import type { Request, Response, NextFunction } from 'express';
import { config, getAllowedOrigins, SESSION_COOKIE_CLEAR_OPTIONS } from '../config.js';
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

function isOriginAllowed(origin: string, req: Request): boolean {
  const normalized = origin.trim().replace(/\/+$/, '');
  const allowedOrigins = getAllowedOrigins();
  if (allowedOrigins.has(normalized)) {
    return true;
  }
  const host = req.get('host');
  if (host && (normalized === `http://${host}` || normalized === `https://${host}`)) {
    return true;
  }
  return false;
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

  if (origin && !isOriginAllowed(origin, req)) {
    res.status(403).json({
      error: 'Odrzucono żądanie z niedozwolonego źródła (ochrona CSRF).',
    });
    return;
  }

  if (!origin && req.headers.referer && !csrfHeader) {
    try {
      const refOrigin = new URL(req.headers.referer).origin;
      if (!isOriginAllowed(refOrigin, req)) {
        res.status(403).json({
          error: 'Odrzucono żądanie z niedozwolonego źródła Referer (ochrona CSRF).',
        });
        return;
      }
    } catch {
      res.status(403).json({
        error: 'Nieprawidłowy nagłówek Referer (ochrona CSRF).',
      });
      return;
    }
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
    if (row && !row.revoked_at && new Date(row.expires_at).getTime() <= Date.now()) {
      db.prepare('DELETE FROM sessions WHERE id = ?').run(row.session_id);
    }
    res.clearCookie(config.sessionCookieName, SESSION_COOKIE_CLEAR_OPTIONS);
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
