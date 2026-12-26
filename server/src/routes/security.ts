import { Router } from 'express';
import { z } from 'zod';
import { getDb } from '../db/database.js';
import { getClientIp, requireAuth, requireRole } from '../middleware/auth.js';
import { writeAuditLog } from '../services/audit.js';

export const securityRouter = Router();
securityRouter.use(requireAuth);

const rolePatchSchema = z.object({
  role: z.enum(['ADMIN', 'FINANCE', 'IT_SECURITY', 'VIEWER']),
});

securityRouter.get('/overview', (req, res) => {
  const db = getDb();
  const orgId = req.authUser!.orgId;
  const rawSeverity = typeof req.query.severity === 'string' ? req.query.severity.trim().toUpperCase() : '';
  const severity = ['INFO', 'WARN', 'SECURITY'].includes(rawSeverity) ? rawSeverity : '';
  const nowIso = new Date().toISOString();

  const users = db
    .prepare(`
      SELECT id, email, full_name, role, failed_login_attempts, locked_until, last_login_at, created_at
      FROM users WHERE org_id = ? ORDER BY created_at ASC
    `)
    .all(orgId);

  const activeSessionsRow = db
    .prepare(`
      SELECT COUNT(*) AS count
      FROM sessions
      WHERE org_id = ? AND revoked_at IS NULL AND expires_at > ?
    `)
    .get(orgId, nowIso) as { count: number };

  const auditLogs = severity
    ? db
        .prepare(`
          SELECT * FROM audit_logs
          WHERE org_id = ? AND severity = ?
          ORDER BY created_at DESC, rowid DESC LIMIT 60
        `)
        .all(orgId, severity)
    : db
        .prepare(`
          SELECT * FROM audit_logs
          WHERE org_id = ?
          ORDER BY created_at DESC, rowid DESC LIMIT 60
        `)
        .all(orgId);

  res.json({
    users,
    activeSessionsCount: activeSessionsRow?.count ?? 0,
    securityControls: [
      {
        id: 'scrypt',
        name: 'Haszowanie haseł scrypt (N=16384) + timingSafeEqual',
        status: 'ACTIVE',
      },
      {
        id: 'sessions',
        name: 'Sesje HttpOnly + HMAC-SHA256 w bazie z natychmiastowym unieważnianiem',
        status: 'ACTIVE',
      },
      {
        id: 'csrf',
        name: 'Ochrona CSRF (SameSite=Lax + Origin/Header verification)',
        status: 'ACTIVE',
      },
      {
        id: 'rbac',
        name: 'Izolacja wielodostępowa (org_id) + RBAC po stronie serwera',
        status: 'ACTIVE',
      },
      {
        id: 'csv_guard',
        name: 'Neutralizacja CSV Formula Injection + walidacja schematów Zod',
        status: 'ACTIVE',
      },
      {
        id: 'lockout',
        name: 'Rate-limiting API i blokada brute-force po 5 błędnych próbach',
        status: 'ACTIVE',
      },
    ],
    auditLogs,
  });
});

securityRouter.patch('/users/:id/role', requireRole('ADMIN'), (req, res) => {
  const parsed = rolePatchSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Nieprawidłowa rola RBAC.' });
    return;
  }

  const db = getDb();
  const orgId = req.authUser!.orgId;
  const target = db
    .prepare('SELECT id, email, role FROM users WHERE id = ? AND org_id = ?')
    .get(String(req.params.id ?? ''), orgId) as { id: string; email: string; role: string } | undefined;

  if (!target) {
    res.status(404).json({ error: 'Nie znaleziono użytkownika w organizacji.' });
    return;
  }

  if (target.role === 'ADMIN' && parsed.data.role !== 'ADMIN') {
    const adminCount = db
      .prepare("SELECT COUNT(*) AS count FROM users WHERE org_id = ? AND role = 'ADMIN'")
      .get(orgId) as { count: number };
    if ((adminCount?.count ?? 0) <= 1) {
      res.status(400).json({ error: 'Organizacja musi posiadać co najmniej jednego administratora.' });
      return;
    }
  }

  db.prepare('UPDATE users SET role = ? WHERE id = ? AND org_id = ?').run(
    parsed.data.role,
    target.id,
    orgId
  );

  writeAuditLog({
    orgId,
    actorUserId: req.authUser!.id,
    actorEmail: req.authUser!.email,
    action: 'RBAC_ROLE_CHANGED',
    resourceType: 'user',
    resourceId: target.id,
    details: { targetEmail: target.email, fromRole: target.role, toRole: parsed.data.role },
    ipAddress: getClientIp(req),
    userAgent: req.get('user-agent') ?? '',
    severity: 'SECURITY',
  });

  res.json({ ok: true });
});

securityRouter.post('/sessions/revoke-all', (req, res) => {
  const db = getDb();
  const nowIso = new Date().toISOString();
  const result = db
    .prepare(`
      UPDATE sessions
      SET revoked_at = datetime('now')
      WHERE user_id = ? AND id != ? AND revoked_at IS NULL AND expires_at > ?
    `)
    .run(req.authUser!.id, req.authUser!.sessionId, nowIso);

  writeAuditLog({
    orgId: req.authUser!.orgId,
    actorUserId: req.authUser!.id,
    actorEmail: req.authUser!.email,
    action: 'OTHER_SESSIONS_REVOKED',
    resourceType: 'session',
    details: { revokedCount: Number(result.changes) },
    ipAddress: getClientIp(req),
    userAgent: req.get('user-agent') ?? '',
    severity: 'SECURITY',
  });

  res.json({ ok: true, revokedCount: Number(result.changes) });
});
