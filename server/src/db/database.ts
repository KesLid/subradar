import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { config } from '../config.js';

let dbInstance: DatabaseSync | null = null;

export function initDatabase(customPath?: string): DatabaseSync {
  if (dbInstance) {
    dbInstance.close();
    dbInstance = null;
  }

  const targetPath = customPath ?? config.dbPath;
  if (targetPath !== ':memory:') {
    fs.mkdirSync(path.dirname(targetPath), { recursive: true });
  }

  const db = new DatabaseSync(targetPath);
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA foreign_keys = ON;');
  db.exec('PRAGMA busy_timeout = 5000;');

  db.exec(`
    CREATE TABLE IF NOT EXISTS organizations (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      nip TEXT NOT NULL,
      industry TEXT NOT NULL DEFAULT 'IT / Software House',
      employee_count INTEGER NOT NULL DEFAULT 50,
      fx_spread_pct REAL NOT NULL DEFAULT 3.8,
      currency TEXT NOT NULL DEFAULT 'PLN',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      org_id TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      full_name TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('ADMIN', 'FINANCE', 'IT_SECURITY', 'VIEWER')),
      failed_login_attempts INTEGER NOT NULL DEFAULT 0,
      locked_until TEXT,
      last_login_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (org_id) REFERENCES organizations(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS sessions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      org_id TEXT NOT NULL,
      token_hash TEXT NOT NULL UNIQUE,
      ip_address TEXT NOT NULL DEFAULT '',
      user_agent TEXT NOT NULL DEFAULT '',
      expires_at TEXT NOT NULL,
      revoked_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (org_id) REFERENCES organizations(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS subscriptions (
      id TEXT PRIMARY KEY,
      org_id TEXT NOT NULL,
      vendor_name TEXT NOT NULL,
      category TEXT NOT NULL,
      department TEXT NOT NULL,
      owner_name TEXT NOT NULL,
      owner_email TEXT NOT NULL,
      billing_cycle TEXT NOT NULL CHECK(billing_cycle IN ('MONTHLY', 'QUARTERLY', 'ANNUAL')),
      amount_original REAL NOT NULL,
      currency TEXT NOT NULL CHECK(currency IN ('PLN', 'USD', 'EUR', 'GBP')),
      amount_pln_monthly REAL NOT NULL,
      seats_purchased INTEGER NOT NULL DEFAULT 1,
      seats_active INTEGER NOT NULL DEFAULT 1,
      renewal_date TEXT NOT NULL,
      notice_period_days INTEGER NOT NULL DEFAULT 30,
      auto_renew INTEGER NOT NULL DEFAULT 1,
      status TEXT NOT NULL CHECK(status IN ('ACTIVE', 'AT_RISK', 'UNDER_REVIEW', 'CANCELLED')),
      is_shadow_it INTEGER NOT NULL DEFAULT 0,
      payment_method TEXT NOT NULL DEFAULT 'Karta firmowa',
      vendor_country TEXT NOT NULL DEFAULT 'USA',
      vat_scheme TEXT NOT NULL CHECK(vat_scheme IN ('KSEF_PL_23', 'IMPORT_USLUG_UE', 'IMPORT_USLUG_NON_UE')),
      invoice_status TEXT NOT NULL CHECK(invoice_status IN ('OK', 'BRAK_FAKTURY', 'DO_ROZLICZENIA')),
      ksef_ref TEXT,
      contract_notes TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (org_id) REFERENCES organizations(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS employees (
      id TEXT PRIMARY KEY,
      org_id TEXT NOT NULL,
      full_name TEXT NOT NULL,
      email TEXT NOT NULL,
      department TEXT NOT NULL,
      job_title TEXT NOT NULL,
      status TEXT NOT NULL CHECK(status IN ('ACTIVE', 'OFFBOARDING', 'LEFT')),
      offboarding_date TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (org_id) REFERENCES organizations(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS license_assignments (
      id TEXT PRIMARY KEY,
      org_id TEXT NOT NULL,
      subscription_id TEXT NOT NULL,
      employee_id TEXT NOT NULL,
      seat_cost_pln REAL NOT NULL DEFAULT 0,
      last_active_at TEXT,
      status TEXT NOT NULL CHECK(status IN ('ACTIVE', 'INACTIVE_ZOMBIE', 'REVOKED')),
      revoked_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (org_id) REFERENCES organizations(id) ON DELETE CASCADE,
      FOREIGN KEY (subscription_id) REFERENCES subscriptions(id) ON DELETE CASCADE,
      FOREIGN KEY (employee_id) REFERENCES employees(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS spend_history (
      id TEXT PRIMARY KEY,
      org_id TEXT NOT NULL,
      month_key TEXT NOT NULL,
      total_pln REAL NOT NULL,
      shadow_it_pln REAL NOT NULL DEFAULT 0,
      fx_loss_pln REAL NOT NULL DEFAULT 0,
      reclaimed_pln REAL NOT NULL DEFAULT 0,
      FOREIGN KEY (org_id) REFERENCES organizations(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS bank_imports (
      id TEXT PRIMARY KEY,
      org_id TEXT NOT NULL,
      filename TEXT NOT NULL,
      bank_format TEXT NOT NULL,
      rows_parsed INTEGER NOT NULL DEFAULT 0,
      vendors_matched INTEGER NOT NULL DEFAULT 0,
      shadow_it_detected INTEGER NOT NULL DEFAULT 0,
      fx_loss_detected_pln REAL NOT NULL DEFAULT 0,
      imported_by TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (org_id) REFERENCES organizations(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id TEXT PRIMARY KEY,
      org_id TEXT NOT NULL,
      actor_user_id TEXT,
      actor_email TEXT NOT NULL,
      action TEXT NOT NULL,
      resource_type TEXT NOT NULL,
      resource_id TEXT,
      details_json TEXT NOT NULL DEFAULT '{}',
      ip_address TEXT NOT NULL DEFAULT '',
      user_agent TEXT NOT NULL DEFAULT '',
      severity TEXT NOT NULL CHECK(severity IN ('INFO', 'WARN', 'SECURITY')),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (org_id) REFERENCES organizations(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_subs_org ON subscriptions(org_id);
    CREATE INDEX IF NOT EXISTS idx_emp_org ON employees(org_id);
    CREATE INDEX IF NOT EXISTS idx_lic_org ON license_assignments(org_id);
    CREATE INDEX IF NOT EXISTS idx_audit_org_created ON audit_logs(org_id, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_sessions_token ON sessions(token_hash);
    CREATE INDEX IF NOT EXISTS idx_sessions_org_exp ON sessions(org_id, expires_at);
    CREATE INDEX IF NOT EXISTS idx_spend_history_org ON spend_history(org_id, month_key);
  `);

  dbInstance = db;
  return db;
}

export function getDb(): DatabaseSync {
  if (!dbInstance) {
    return initDatabase();
  }
  return dbInstance;
}

let transactionDepth = 0;

export function withTransaction<T>(fn: () => T): T {
  const db = getDb();
  const isOuter = transactionDepth === 0;
  if (isOuter) {
    db.exec('BEGIN IMMEDIATE');
  }
  transactionDepth++;
  try {
    const result = fn();
    transactionDepth--;
    if (isOuter) {
      db.exec('COMMIT');
    }
    return result;
  } catch (err) {
    transactionDepth--;
    if (isOuter) {
      try {
        db.exec('ROLLBACK');
      } catch {
        // ignore rollback error if connection already rolled back
      }
    }
    throw err;
  }
}

export function purgeExpiredSessions(nowIso: string = new Date().toISOString()): number {
  const db = getDb();
  const result = db.prepare('DELETE FROM sessions WHERE expires_at <= ?').run(nowIso);
  return Number(result.changes);
}

export function closeDatabase(): void {
  if (dbInstance) {
    dbInstance.close();
    dbInstance = null;
    transactionDepth = 0;
  }
}
