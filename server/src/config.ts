import crypto from 'node:crypto';
import path from 'node:path';

const isProduction = process.env.NODE_ENV === 'production';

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

export const config = {
  nodeEnv: process.env.NODE_ENV || 'development',
  isProduction,
  port: Number(process.env.PORT || 4000),
  sessionSecret: resolveSessionSecret(),
  dbPath:
    process.env.DB_PATH ||
    path.resolve(process.cwd(), 'data', 'subradar.db'),
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  cookieSecure: process.env.COOKIE_SECURE === 'true' || isProduction,
  sessionCookieName: 'subradar_session',
  sessionTtlMs: 1000 * 60 * 60 * 12, // 12 hours
  maxLoginFailures: 5,
  lockoutMinutes: 15,
  maxCsvUploadBytes: 5 * 1024 * 1024, // 5 MB
} as const;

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
