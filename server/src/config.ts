import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const isProduction = process.env.NODE_ENV === 'production';
const currentDir = path.dirname(fileURLToPath(import.meta.url));
const serverRoot = path.resolve(currentDir, '..');

function resolvePort(): number {
  const parsed = Number(process.env.PORT);
  if (Number.isInteger(parsed) && parsed > 0 && parsed <= 65535) {
    return parsed;
  }
  return 4000;
}

function resolveSessionSecret(): string {
  const fromEnv = process.env.SESSION_SECRET?.trim();
  if (fromEnv && fromEnv.length >= 32) {
    return fromEnv;
  }
  if (isProduction) {
    throw new Error(
      'CRITICAL SECURITY ERROR: SESSION_SECRET must be set to at least 32 characters in production.'
    );
  }
  // Ephemeral strong dev secret (regenerated if not provided via .env)
  return process.env.VITEST
    ? 'vitest-deterministic-32-byte-secret-key-for-testing-only'
    : crypto.randomBytes(32).toString('hex');
}

function normalizeOrigin(origin: string): string {
  return origin.trim().replace(/\/+$/, '');
}

const port = resolvePort();
const clientOrigin = normalizeOrigin(process.env.CLIENT_ORIGIN || 'http://localhost:5173');
const cookieSecure =
  process.env.COOKIE_SECURE !== undefined
    ? process.env.COOKIE_SECURE === 'true'
    : isProduction;

export const config = {
  nodeEnv: process.env.NODE_ENV || 'development',
  isProduction,
  serverRoot,
  port,
  sessionSecret: resolveSessionSecret(),
  dbPath:
    process.env.DB_PATH ||
    path.resolve(serverRoot, 'data', 'subradar.db'),
  clientOrigin,
  cookieSecure,
  sessionCookieName: 'subradar_session',
  sessionTtlMs: 1000 * 60 * 60 * 12, // 12 hours
  maxLoginFailures: 5,
  lockoutMinutes: 15,
  maxCsvUploadBytes: 5 * 1024 * 1024, // 5 MB
} as const;

export const SESSION_COOKIE_CLEAR_OPTIONS = {
  httpOnly: true,
  sameSite: 'lax' as const,
  secure: config.cookieSecure,
  path: '/',
};

export function getAllowedOrigins(): Set<string> {
  const origins = new Set<string>([
    `http://localhost:${config.port}`,
    `http://127.0.0.1:${config.port}`,
    'http://localhost:5173',
    'http://127.0.0.1:5173',
  ]);
  for (const part of config.clientOrigin.split(',')) {
    const clean = normalizeOrigin(part);
    if (clean) origins.add(clean);
  }
  return origins;
}

// Referencyjne kursy średnie NBP Tabela A (PLN)
export const NBP_FX_RATES: Record<string, number> = {
  PLN: 1.0,
  USD: 3.98,
  EUR: 4.28,
  GBP: 5.04,
};

export function toPln(amount: number, currency: string): number {
  const rate = NBP_FX_RATES[currency.toUpperCase()] ?? 1.0;
  return Math.round(amount * rate * 100) / 100;
}

export function normalizeMonthlyPln(
  amountOriginal: number,
  currency: string,
  billingCycle: string
): number {
  const pln = toPln(amountOriginal, currency);
  if (billingCycle === 'ANNUAL') {
    return Math.round((pln / 12) * 100) / 100;
  }
  if (billingCycle === 'QUARTERLY') {
    return Math.round((pln / 3) * 100) / 100;
  }
  return pln;
}
