import { getDb } from '../db/database.js';
import { newId } from './security.js';

export type AuditSeverity = 'INFO' | 'WARN' | 'SECURITY';

export interface AuditEntryInput {
  orgId: string;
  actorUserId?: string | null;
  actorEmail: string;
  action: string;
  resourceType: string;
  resourceId?: string | null;
  details?: Record<string, unknown>;
  ipAddress?: string;
  userAgent?: string;
  severity?: AuditSeverity;
}

export function writeAuditLog(entry: AuditEntryInput): void {
  const db = getDb();
  const stmt = db.prepare(`
    INSERT INTO audit_logs (
      id, org_id, actor_user_id, actor_email, action,
      resource_type, resource_id, details_json, ip_address, user_agent, severity
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  stmt.run(
    newId('aud'),
    entry.orgId,
    entry.actorUserId ?? null,
    entry.actorEmail,
    entry.action,
    entry.resourceType,
    entry.resourceId ?? null,
    JSON.stringify(entry.details ?? {}),
    (entry.ipAddress ?? '').slice(0, 64),
    (entry.userAgent ?? '').slice(0, 200),
    entry.severity ?? 'INFO'
  );
}
