import type { Organization } from '../types';

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const headers = new Headers(options.headers);
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }
  headers.set('X-SubRadar-CSRF', '1');

  const response = await fetch(path, {
    ...options,
    headers,
    credentials: 'include',
  });

  if (!response.ok) {
    let msg = `Błąd zapytania (${response.status})`;
    try {
      const data = (await response.json()) as { error?: string };
      if (data?.error) msg = data.error;
    } catch {
      // ignore non-JSON error
    }
    throw new ApiError(msg, response.status);
  }

  return (await response.json()) as T;
}

export async function downloadAuthenticatedFile(
  path: string,
  fallbackFilename: string
): Promise<void> {
  const response = await fetch(path, {
    method: 'GET',
    credentials: 'include',
  });

  if (!response.ok) {
    let msg = `Nie udało się pobrać pliku (${response.status})`;
    try {
      const data = (await response.json()) as { error?: string };
      if (data?.error) msg = data.error;
    } catch {
      // ignore non-JSON error
    }
    throw new ApiError(msg, response.status);
  }

  const disposition = response.headers.get('Content-Disposition') ?? '';
  const match = disposition.match(/filename="?([^";]+)"?/i);
  const filename = match?.[1]?.trim() || fallbackFilename;

  const blob = await response.blob();
  const objectUrl = URL.createObjectURL(blob);
  try {
    const link = document.createElement('a');
    link.href = objectUrl;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export async function copyTextToClipboard(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // fall through to textarea fallback
    }
  }

  if (typeof document === 'undefined') return false;
  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.setAttribute('readonly', '');
  textarea.style.position = 'fixed';
  textarea.style.top = '-9999px';
  textarea.style.left = '-9999px';
  document.body.appendChild(textarea);
  textarea.select();
  try {
    return document.execCommand('copy');
  } catch {
    return false;
  } finally {
    textarea.remove();
  }
}

export function normalizeOrganization(org: Organization): Organization {
  const count = org.employeeCount ?? org.employee_count;
  return {
    ...org,
    employeeCount: count,
    employee_count: count,
  };
}

export function formatPln(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return new Intl.NumberFormat('pl-PL', {
    style: 'currency',
    currency: 'PLN',
    maximumFractionDigits: 0,
  }).format(Math.round(safe));
}

export function formatPlnExact(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return new Intl.NumberFormat('pl-PL', {
    style: 'currency',
    currency: 'PLN',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(safe);
}

export function formatOriginalCurrency(amount: number, currency: string): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const safeCurrency = currency || 'PLN';
  try {
    return new Intl.NumberFormat('pl-PL', {
      style: 'currency',
      currency: safeCurrency,
      maximumFractionDigits: 2,
    }).format(safe);
  } catch {
    return `${safe.toFixed(2)} ${safeCurrency}`;
  }
}

export function formatNip(nip: string): string {
  const d = (nip ?? '').replace(/\D/g, '');
  if (d.length !== 10) return nip ?? '';
  return `${d.slice(0, 3)}-${d.slice(3, 6)}-${d.slice(6, 8)}-${d.slice(8, 10)}`;
}

export function formatDatePl(iso: string | null | undefined): string {
  if (!iso) return '—';
  const parts = iso.slice(0, 10).split('-');
  if (parts.length !== 3) return iso;
  return `${parts[2]}.${parts[1]}.${parts[0]}`;
}
