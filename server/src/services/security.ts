import crypto from 'node:crypto';
import { config } from '../config.js';

const SCRYPT_KEYLEN = 64;
const SCRYPT_OPTIONS = { N: 16384, r: 8, p: 1 } as const;

/**
 * Memory-hard password hashing using Node native scrypt + 32-byte CSPRNG salt.
 */
export function hashPassword(plain: string): string {
  const salt = crypto.randomBytes(32).toString('hex');
  const derived = crypto
    .scryptSync(plain, salt, SCRYPT_KEYLEN, SCRYPT_OPTIONS)
    .toString('hex');
  return `scrypt$16384$8$1$${salt}$${derived}`;
}

/**
 * Constant-time password verification preventing timing side-channels.
 */
export function verifyPassword(plain: string, storedHash: string): boolean {
  const parts = storedHash.split('$');
  if (parts.length !== 6 || parts[0] !== 'scrypt') {
    return false;
  }
  const salt = parts[4];
  const expectedHex = parts[5];
  if (!salt || !expectedHex || !/^[0-9a-f]+$/i.test(expectedHex) || expectedHex.length !== SCRYPT_KEYLEN * 2) {
    return false;
  }

  const derived = crypto.scryptSync(plain, salt, SCRYPT_KEYLEN, SCRYPT_OPTIONS);
  const expected = Buffer.from(expectedHex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

/**
 * Generates an opaque, cryptographically random session token and its HMAC-SHA256 digest
 * for safe storage in SQLite (even a full DB read never leaks active session tokens).
 */
export function generateSessionToken(): { rawToken: string; tokenHash: string } {
  const rawToken = crypto.randomBytes(32).toString('base64url');
  const tokenHash = hashSessionToken(rawToken);
  return { rawToken, tokenHash };
}

export function hashSessionToken(rawToken: string): string {
  return crypto
    .createHmac('sha256', config.sessionSecret)
    .update(rawToken)
    .digest('hex');
}

/**
 * Validates Polish NIP (10 digits) including official weighted modulo-11 checksum.
 */
export function validatePolishNip(rawNip: string): boolean {
  const digits = rawNip.replace(/[\s-]/g, '');
  if (!/^\d{10}$/.test(digits)) return false;
  const weights = [6, 5, 7, 2, 3, 4, 5, 6, 7];
  let sum = 0;
  for (let i = 0; i < 9; i++) {
    sum += Number(digits[i]) * (weights[i] ?? 0);
  }
  const control = sum % 11;
  return control !== 10 && control === Number(digits[9]);
}

/**
 * Neutralizes CSV Formula Injection (DDE / Excel =, +, -, @, tab, CR, LF) on export.
 */
export function sanitizeCsvCell(value: unknown): string {
  const raw = value === null || value === undefined ? '' : String(value);
  const needsFormulaGuard = /^[\t\r\n]|^[ ]*[=+\-@]/.test(raw);
  const safe = needsFormulaGuard ? `'${raw}` : raw;
  const escaped = safe.replace(/"/g, '""');
  return `"${escaped}"`;
}

/**
 * Generates an RFC 5545 safe string for .ics calendar exports (prevents CRLF/CR injection).
 */
export function sanitizeIcsText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r\n|\r|\n/g, '\\n');
}

/**
 * Validates a strict calendar date in YYYY-MM-DD format (rejects 2027-02-31, 2027-13-45, etc.).
 */
export function isValidIsoDate(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const dt = new Date(Date.UTC(year, month - 1, day));
  return (
    dt.getUTCFullYear() === year &&
    dt.getUTCMonth() === month - 1 &&
    dt.getUTCDate() === day
  );
}

export function newId(prefix: string): string {
  return `${prefix}_${crypto.randomBytes(10).toString('hex')}`;
}
