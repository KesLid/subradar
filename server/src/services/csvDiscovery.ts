import { NBP_FX_RATES, toPln } from '../config.js';

export interface KnownSaasFingerprint {
  pattern: RegExp;
  vendorName: string;
  category: string;
  defaultDepartment: string;
  vendorCountry: string;
  vatScheme: 'KSEF_PL_23' | 'IMPORT_USLUG_UE' | 'IMPORT_USLUG_NON_UE';
}

export const SAAS_FINGERPRINTS: KnownSaasFingerprint[] = [
  { pattern: /aws|amazon web services/i, vendorName: 'AWS EMEA SARL', category: 'Chmura i Infrastruktura', defaultDepartment: 'Engineering', vendorCountry: 'Luksemburg', vatScheme: 'IMPORT_USLUG_UE' },
  { pattern: /google\s*\*?cloud|gcp/i, vendorName: 'Google Cloud EMEA', category: 'Chmura i Infrastruktura', defaultDepartment: 'Engineering', vendorCountry: 'Irlandia', vatScheme: 'IMPORT_USLUG_UE' },
  { pattern: /google\s*\*?workspace|gsuite/i, vendorName: 'Google Workspace', category: 'Komunikacja i Biuro', defaultDepartment: 'Operations', vendorCountry: 'Irlandia', vatScheme: 'IMPORT_USLUG_UE' },
  { pattern: /github/i, vendorName: 'GitHub Enterprise Cloud', category: 'DevOps i Kod', defaultDepartment: 'Engineering', vendorCountry: 'USA', vatScheme: 'IMPORT_USLUG_NON_UE' },
  { pattern: /gitlab/i, vendorName: 'GitLab', category: 'DevOps i Kod', defaultDepartment: 'Engineering', vendorCountry: 'USA', vatScheme: 'IMPORT_USLUG_NON_UE' },
  { pattern: /figma/i, vendorName: 'Figma Organization', category: 'Projektowanie i UX', defaultDepartment: 'Design', vendorCountry: 'USA', vatScheme: 'IMPORT_USLUG_NON_UE' },
  { pattern: /canva/i, vendorName: 'Canva Teams', category: 'Projektowanie i UX', defaultDepartment: 'Marketing', vendorCountry: 'Australia', vatScheme: 'IMPORT_USLUG_NON_UE' },
  { pattern: /adobe/i, vendorName: 'Adobe Creative Cloud', category: 'Projektowanie i UX', defaultDepartment: 'Design', vendorCountry: 'Irlandia', vatScheme: 'IMPORT_USLUG_UE' },
  { pattern: /slack/i, vendorName: 'Slack Pro', category: 'Komunikacja i Biuro', defaultDepartment: 'Operations', vendorCountry: 'Irlandia', vatScheme: 'IMPORT_USLUG_UE' },
  { pattern: /hubspot/i, vendorName: 'HubSpot Marketing & Sales Pro', category: 'CRM i Sprzedaż', defaultDepartment: 'Sales', vendorCountry: 'Irlandia', vatScheme: 'IMPORT_USLUG_UE' },
  { pattern: /pipedrive/i, vendorName: 'Pipedrive', category: 'CRM i Sprzedaż', defaultDepartment: 'Sales', vendorCountry: 'Estonia', vatScheme: 'IMPORT_USLUG_UE' },
  { pattern: /datadog/i, vendorName: 'Datadog Pro', category: 'Monitoring i Security', defaultDepartment: 'Engineering', vendorCountry: 'USA', vatScheme: 'IMPORT_USLUG_NON_UE' },
  { pattern: /sentry/i, vendorName: 'Sentry Team', category: 'Monitoring i Security', defaultDepartment: 'Engineering', vendorCountry: 'USA', vatScheme: 'IMPORT_USLUG_NON_UE' },
  { pattern: /cloudflare/i, vendorName: 'Cloudflare Business', category: 'Chmura i Infrastruktura', defaultDepartment: 'Security', vendorCountry: 'USA', vatScheme: 'IMPORT_USLUG_NON_UE' },
  { pattern: /vercel/i, vendorName: 'Vercel Pro', category: 'Chmura i Infrastruktura', defaultDepartment: 'Engineering', vendorCountry: 'USA', vatScheme: 'IMPORT_USLUG_NON_UE' },
  { pattern: /openai|chatgpt/i, vendorName: 'OpenAI ChatGPT Team', category: 'AI i LLM', defaultDepartment: 'Engineering', vendorCountry: 'USA', vatScheme: 'IMPORT_USLUG_NON_UE' },
  { pattern: /anthropic|claude\.ai/i, vendorName: 'Anthropic Claude Team', category: 'AI i LLM', defaultDepartment: 'Engineering', vendorCountry: 'USA', vatScheme: 'IMPORT_USLUG_NON_UE' },
  { pattern: /cursor|anysphere/i, vendorName: 'Cursor Business', category: 'AI i LLM', defaultDepartment: 'Engineering', vendorCountry: 'USA', vatScheme: 'IMPORT_USLUG_NON_UE' },
  { pattern: /midjourney/i, vendorName: 'Midjourney Pro', category: 'AI i LLM', defaultDepartment: 'Marketing', vendorCountry: 'USA', vatScheme: 'IMPORT_USLUG_NON_UE' },
  { pattern: /perplexity/i, vendorName: 'Perplexity Pro', category: 'AI i LLM', defaultDepartment: 'Sales', vendorCountry: 'USA', vatScheme: 'IMPORT_USLUG_NON_UE' },
  { pattern: /linear/i, vendorName: 'Linear Plus', category: 'Zarządzanie Projektami', defaultDepartment: 'Engineering', vendorCountry: 'USA', vatScheme: 'IMPORT_USLUG_NON_UE' },
  { pattern: /atlassian|jira|confluence/i, vendorName: 'Atlassian Jira Cloud', category: 'Zarządzanie Projektami', defaultDepartment: 'Operations', vendorCountry: 'Holandia', vatScheme: 'IMPORT_USLUG_UE' },
  { pattern: /notion/i, vendorName: 'Notion Business', category: 'Zarządzanie Wiedzą', defaultDepartment: 'Operations', vendorCountry: 'USA', vatScheme: 'IMPORT_USLUG_NON_UE' },
  { pattern: /miro/i, vendorName: 'Miro Business', category: 'Projektowanie i UX', defaultDepartment: 'Design', vendorCountry: 'Holandia', vatScheme: 'IMPORT_USLUG_UE' },
  { pattern: /loom/i, vendorName: 'Loom Business', category: 'Komunikacja i Biuro', defaultDepartment: 'Marketing', vendorCountry: 'USA', vatScheme: 'IMPORT_USLUG_NON_UE' },
  { pattern: /zoom\.us|zoom video/i, vendorName: 'Zoom Workplace Pro', category: 'Komunikacja i Biuro', defaultDepartment: 'Sales', vendorCountry: 'USA', vatScheme: 'IMPORT_USLUG_NON_UE' },
  { pattern: /1password|agilebits/i, vendorName: '1Password Business', category: 'Monitoring i Security', defaultDepartment: 'Security', vendorCountry: 'Kanada', vatScheme: 'IMPORT_USLUG_NON_UE' },
  { pattern: /fakturownia/i, vendorName: 'Fakturownia Max', category: 'Finanse i Księgowość', defaultDepartment: 'Finance', vendorCountry: 'Polska', vatScheme: 'KSEF_PL_23' },
  { pattern: /baselinker/i, vendorName: 'BaseLinker Pro', category: 'E-commerce i Logistyka', defaultDepartment: 'Operations', vendorCountry: 'Polska', vatScheme: 'KSEF_PL_23' },
  { pattern: /mailerlite|mailchimp|brevo/i, vendorName: 'Brevo / Email Marketing', category: 'Marketing i Analityka', defaultDepartment: 'Marketing', vendorCountry: 'Francja', vatScheme: 'IMPORT_USLUG_UE' },
  { pattern: /ahrefs|semrush/i, vendorName: 'Ahrefs Standard', category: 'Marketing i Analityka', defaultDepartment: 'Marketing', vendorCountry: 'Singapur', vatScheme: 'IMPORT_USLUG_NON_UE' },
  { pattern: /make\.com|zapier/i, vendorName: 'Make.com / Zapier', category: 'Automatyzacja', defaultDepartment: 'Operations', vendorCountry: 'Czechy', vatScheme: 'IMPORT_USLUG_UE' },
  { pattern: /docusign|autenti/i, vendorName: 'Autenti / e-Podpis', category: 'Finanse i Księgowość', defaultDepartment: 'Operations', vendorCountry: 'Polska', vatScheme: 'KSEF_PL_23' },
];

export interface DetectedVendorCharge {
  vendorName: string;
  category: string;
  department: string;
  vendorCountry: string;
  vatScheme: 'KSEF_PL_23' | 'IMPORT_USLUG_UE' | 'IMPORT_USLUG_NON_UE';
  currency: 'PLN' | 'USD' | 'EUR' | 'GBP';
  originalAmount: number;
  chargedPln: number;
  nbpFairPln: number;
  fxSpreadLossPln: number;
  occurrences: number;
  lastDate: string;
  rawDescriptions: string[];
  alreadyTracked: boolean;
  isShadowItCandidate: boolean;
}

export interface CsvParseResult {
  bankFormat: string;
  rowsParsed: number;
  saasTransactionsMatched: number;
  totalDetectedPln: number;
  totalFxSpreadLossPln: number;
  shadowItCount: number;
  vendors: DetectedVendorCharge[];
}

function splitCsvLine(line: string, delimiter: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

function normalizeHeaderToken(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ł/g, 'l')
    .replace(/Ł/g, 'l')
    .replace(/[#_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

function detectDelimiter(line: string): string {
  const candidates = [';', ',', '\t'] as const;
  let best: string = ',';
  let bestCount = 0;
  for (const delim of candidates) {
    const count = splitCsvLine(line, delim).length;
    if (count > bestCount) {
      bestCount = count;
      best = delim;
    }
  }
  return best;
}

function parsePolishNumber(raw: string): number {
  // Strip currency symbols/codes and spaces (including NBSP), keep digits, separators, leading sign
  const stripped = raw
    .replace(/\b(PLN|USD|EUR|GBP|CHF|ZŁ|ZL)\b/gi, '')
    .replace(/[\s\u00A0$€£]/g, '')
    .trim();
  if (!stripped || !/^[+-]?\d[\d.,]*$/.test(stripped)) {
    return 0;
  }
  const hasComma = stripped.includes(',');
  const hasDot = stripped.includes('.');
  let normalized: string;
  if (hasComma && (!hasDot || stripped.lastIndexOf(',') > stripped.lastIndexOf('.'))) {
    // European decimal comma (e.g. -1.234,56 or -1234,56)
    const parts = stripped.replace(/\./g, '').split(',');
    if (parts.length > 2) return 0;
    normalized = parts.join('.');
  } else {
    // US decimal dot (e.g. -1,234.56 or -1234.56)
    const parts = stripped.replace(/,/g, '').split('.');
    if (parts.length > 2) return 0;
    normalized = parts.join('.');
  }
  const val = Number.parseFloat(normalized);
  return Number.isFinite(val) ? Math.abs(val) : 0;
}

function parseCurrencyCode(raw: string | undefined): 'PLN' | 'USD' | 'EUR' | 'GBP' | null {
  if (!raw) return null;
  const upper = raw.toUpperCase().trim();
  if (upper === 'PLN' || upper === 'USD' || upper === 'EUR' || upper === 'GBP') {
    return upper;
  }
  return null;
}

function extractIsoDate(raw: string): string {
  const trimmed = raw.trim();
  // YYYY-MM-DD or YYYY-MM-DD HH:MM:SS
  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})/.exec(trimmed);
  if (isoMatch) {
    return `${isoMatch[1]}-${isoMatch[2]}-${isoMatch[3]}`;
  }
  // DD.MM.YYYY or DD-MM-YYYY (common in PKO BP / ING / mBank)
  const plMatch = /^(\d{2})[.-](\d{2})[.-](\d{4})/.exec(trimmed);
  if (plMatch) {
    return `${plMatch[3]}-${plMatch[2]}-${plMatch[1]}`;
  }
  return new Date().toISOString().slice(0, 10);
}

function isHeaderCandidate(normalizedHeaders: string[]): boolean {
  if (normalizedHeaders.length < 2) return false;
  const hasDate = normalizedHeaders.some((h) => h.includes('data') || h.includes('date'));
  const hasDesc = normalizedHeaders.some((h) =>
    ['opis', 'tytul', 'merchant', 'description', 'kontrahent', 'vendor', 'odbiorca'].some((k) =>
      h.includes(k)
    )
  );
  const hasAmount = normalizedHeaders.some((h) =>
    ['kwota', 'amount', 'charged', 'obciazenie', 'wartosc'].some((k) => h.includes(k))
  );
  return (hasDate && (hasDesc || hasAmount)) || (hasDesc && hasAmount);
}

export function analyzeBankCsv(
  csvText: string,
  existingVendorNames: string[]
): CsvParseResult {
  const normalizedLines = csvText
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (normalizedLines.length < 2) {
    return {
      bankFormat: 'Nieznany',
      rowsParsed: 0,
      saasTransactionsMatched: 0,
      totalDetectedPln: 0,
      totalFxSpreadLossPln: 0,
      shadowItCount: 0,
      vendors: [],
    };
  }

  // Locate header row (handles mBank/ING/PKO BP exports with preamble metadata lines)
  let headerRowIdx = 0;
  for (let i = 0; i < Math.min(normalizedLines.length - 1, 15); i++) {
    const line = normalizedLines[i] ?? '';
    const delim = detectDelimiter(line);
    const cols = splitCsvLine(line, delim).map(normalizeHeaderToken);
    if (isHeaderCandidate(cols)) {
      headerRowIdx = i;
      break;
    }
  }

  const headerLine = normalizedLines[headerRowIdx] ?? '';
  const delimiter = detectDelimiter(headerLine);
  const headers = splitCsvLine(headerLine, delimiter).map(normalizeHeaderToken);

  let bankFormat = 'Uniwersalny CSV';
  if (
    headers.some(
      (h) =>
        h.includes('data ksiegowania') ||
        h.includes('data operacji') ||
        h.includes('opis operacji') ||
        h.includes('dane kontrahenta')
    )
  ) {
    bankFormat = 'mBank / ING / PKO BP (PL)';
  } else if (
    headers.some(
      (h) =>
        h.includes('started date') ||
        h.includes('completed date') ||
        h.includes('date started') ||
        h.includes('date completed')
    )
  ) {
    bankFormat = 'Revolut Business';
  } else if (headers.some((h) => h.includes('merchant') && h.includes('charged pln'))) {
    bankFormat = 'SubRadar / Karta Firmowa CSV';
  }

  const findCol = (candidates: string[], fallback: number, exclude: number[] = []): number => {
    for (const candidate of candidates) {
      const idx = headers.findIndex((h, i) => !exclude.includes(i) && h.includes(candidate));
      if (idx >= 0) return idx;
    }
    return fallback;
  };

  const dateIdx = findCol(['data ksiegowania', 'data operacji', 'date completed', 'completed date', 'date started', 'started date', 'data', 'date'], 0);
  const descIdx = findCol(['opis operacji', 'opis transakcji', 'opis', 'tytul', 'merchant', 'description', 'dane kontrahenta', 'kontrahent', 'vendor'], 1);
  const stateIdx = findCol(['state', 'status'], -1);

  const amountOrigIdx = findCol(['kwota orig', 'orig amount', 'original amount', 'amount orig', 'kwota waluta', 'kwota w walucie'], -1);
  const origCurrencyIdx = findCol(['orig currency', 'waluta orig', 'waluta operacji', 'waluta', 'currency'], -1);
  const paymentCurrencyIdx = findCol(['payment currency', 'waluta rachunku'], -1, origCurrencyIdx >= 0 ? [origCurrencyIdx] : []);

  // Explicit PLN settlement column (distinct from generic foreign-currency amount)
  const explicitPlnIdx = findCol(
    ['charged pln', 'kwota pln', 'kwota w pln', 'obciazenie pln'],
    -1,
    amountOrigIdx >= 0 ? [amountOrigIdx] : []
  );
  const genericAmountIdx = findCol(
    ['total amount', 'kwota transakcji', 'kwota', 'amount', 'obciazenie'],
    2,
    amountOrigIdx >= 0 ? [amountOrigIdx] : []
  );

  // Build normalized existing vendor lookup + fingerprint lookup to prevent false prefix matches
  const existingExactLower = new Set(existingVendorNames.map((n) => n.trim().toLowerCase()));
  const existingMatchedVendors = new Set<string>();
  for (const name of existingVendorNames) {
    const matchedFp = SAAS_FINGERPRINTS.find((f) => f.pattern.test(name));
    if (matchedFp) {
      existingMatchedVendors.add(matchedFp.vendorName);
    }
  }

  const byVendor = new Map<string, DetectedVendorCharge>();

  let rowsParsed = 0;
  let saasTransactionsMatched = 0;

  for (let i = headerRowIdx + 1; i < normalizedLines.length; i++) {
    const cols = splitCsvLine(normalizedLines[i] ?? '', delimiter);
    if (cols.length < 2) continue;
    rowsParsed++;

    // Skip failed/reverted/declined card transactions (e.g. Revolut State column)
    if (stateIdx >= 0) {
      const stateVal = (cols[stateIdx] ?? '').trim().toUpperCase();
      if (stateVal && ['FAILED', 'REVERTED', 'DECLINED', 'CANCELLED', 'PENDING'].includes(stateVal)) {
        continue;
      }
    }

    const rawDate = extractIsoDate(cols[dateIdx] ?? '');
    // Some Polish banks split merchant across Opis + Kontrahent; fall back cleanly
    const primaryDesc = (cols[descIdx] ?? '').trim();
    const description = primaryDesc || cols.join(' ');
    const fp = SAAS_FINGERPRINTS.find((f) => f.pattern.test(description));
    if (!fp) continue;

    const origCurr = parseCurrencyCode(origCurrencyIdx >= 0 ? cols[origCurrencyIdx] : undefined);
    const payCurr = parseCurrencyCode(paymentCurrencyIdx >= 0 ? cols[paymentCurrencyIdx] : undefined);
    const inlineCurrMatch = /\b(USD|EUR|GBP|PLN)\b/i.exec(cols[genericAmountIdx] ?? '');
    const inlineCurr = parseCurrencyCode(inlineCurrMatch?.[1]);
    const currency: 'PLN' | 'USD' | 'EUR' | 'GBP' = origCurr ?? payCurr ?? inlineCurr ?? 'PLN';

    const origRaw = amountOrigIdx >= 0 ? parsePolishNumber(cols[amountOrigIdx] ?? '0') : 0;
    const explicitPlnRaw = explicitPlnIdx >= 0 ? parsePolishNumber(cols[explicitPlnIdx] ?? '0') : 0;
    const genericAmtRaw = genericAmountIdx >= 0 ? parsePolishNumber(cols[genericAmountIdx] ?? '0') : 0;

    // Determine whether we have an actual PLN settlement column vs single-currency amount
    const hasPlnSettlement =
      explicitPlnIdx >= 0 ||
      (amountOrigIdx >= 0 && genericAmountIdx >= 0 && (payCurr === 'PLN' || payCurr === null));

    let originalAmount = 0;
    let chargedPln = 0;

    if (hasPlnSettlement) {
      const plnRaw = explicitPlnIdx >= 0 ? explicitPlnRaw : genericAmtRaw;
      if (origRaw > 0) {
        originalAmount = origRaw;
        const nbpFair = toPln(originalAmount, currency);
        chargedPln = plnRaw > 0 ? plnRaw : nbpFair;
      } else if (plnRaw > 0) {
        chargedPln = plnRaw;
        originalAmount =
          currency === 'PLN'
            ? plnRaw
            : Math.round((plnRaw / (NBP_FX_RATES[currency] ?? 1)) * 100) / 100;
      }
    } else {
      // Single amount column denominated in `currency` (e.g., Revolut USD statement or ING EUR account)
      const amt = origRaw > 0 ? origRaw : genericAmtRaw;
      if (amt > 0) {
        originalAmount = amt;
        chargedPln = toPln(originalAmount, currency);
      }
    }

    // Ignore zero / malformed / non-numeric rows so preview & commit never fail Zod validation
    if (originalAmount <= 0 || chargedPln <= 0) {
      continue;
    }

    saasTransactionsMatched++;

    const nbpFairPln = toPln(originalAmount, currency);
    const fxSpreadLossPln =
      currency !== 'PLN' && chargedPln > nbpFairPln
        ? Math.round((chargedPln - nbpFairPln) * 100) / 100
        : 0;

    const alreadyTracked =
      existingMatchedVendors.has(fp.vendorName) ||
      existingExactLower.has(fp.vendorName.toLowerCase());

    const existing = byVendor.get(fp.vendorName);
    if (existing) {
      existing.occurrences += 1;
      existing.fxSpreadLossPln = Math.round((existing.fxSpreadLossPln + fxSpreadLossPln) * 100) / 100;
      // Only update latest run-rate amount/currency when this row is newer or same date (handles newest-first exports!)
      if (rawDate >= existing.lastDate) {
        existing.lastDate = rawDate;
        existing.currency = currency;
        existing.originalAmount = originalAmount;
        existing.chargedPln = chargedPln;
        existing.nbpFairPln = nbpFairPln;
      }
      if (!existing.rawDescriptions.includes(description)) {
        existing.rawDescriptions.push(description);
      }
    } else {
      byVendor.set(fp.vendorName, {
        vendorName: fp.vendorName,
        category: fp.category,
        department: fp.defaultDepartment,
        vendorCountry: fp.vendorCountry,
        vatScheme: fp.vatScheme,
        currency,
        originalAmount,
        chargedPln,
        nbpFairPln,
        fxSpreadLossPln,
        occurrences: 1,
        lastDate: rawDate,
        rawDescriptions: [description],
        alreadyTracked,
        isShadowItCandidate: !alreadyTracked,
      });
    }
  }

  const vendors = Array.from(byVendor.values()).sort((a, b) => b.chargedPln - a.chargedPln);
  const totalDetectedPln = Math.round(vendors.reduce((acc, v) => acc + v.chargedPln, 0) * 100) / 100;
  const totalFxSpreadLossPln =
    Math.round(vendors.reduce((acc, v) => acc + v.fxSpreadLossPln, 0) * 100) / 100;
  const shadowItCount = vendors.filter((v) => v.isShadowItCandidate).length;

  return {
    bankFormat,
    rowsParsed,
    saasTransactionsMatched,
    totalDetectedPln,
    totalFxSpreadLossPln,
    shadowItCount,
    vendors,
  };
}

export const SAMPLE_POLISH_BANK_CSV = `data_ksiegowania;opis_operacji;kwota_orig;waluta;charged_pln
2026-12-02;AWS EMEA SARL LUXEMBOURG CARD *4419;2850.00;EUR;12689.20
2026-12-03;OPENAI *CHATGPT TEAM SAN FRANCISCO;840.00;USD;3491.04
2026-12-04;MIDJOURNEY INC SAN FRANCISCO *8821;240.00;USD;998.40
2026-12-05;MIRO.COM AMSTERDAM NL CARD *1190;320.00;EUR;1424.96
2026-12-06;AHREFS PTE LTD SINGAPORE *8821;249.00;USD;1036.84
2026-12-08;PERPLEXITY.AI PRO SAN FRANCISCO;160.00;USD;665.60
2026-12-10;LOOM INC SAN FRANCISCO CARD *1190;180.00;USD;748.80
2026-12-11;VERCEL INC SAN FRANCISCO *4419;420.00;USD;1747.20
2026-12-12;CLOUDFLARE INC SAN FRANCISCO *4419;250.00;USD;1040.00
2026-12-14;MAKE.COM CELONIS PRAGUE CZ *4419;119.00;EUR;529.55
2026-12-15;1PASSWORD BUSINESS TORONTO CA;480.00;USD;1996.80
2026-12-17;ZABKA POLSKA WARSZAWA KARTA *1190;34.50;PLN;34.50
2026-12-18;ORLEN STACJA 412 POZNAN;289.00;PLN;289.00
2026-12-20;DATADOG INC NEW YORK CARD *4419;1480.00;USD;6156.80
2026-12-22;PKP INTERCITY BILET ONLINE;169.00;PLN;169.00`;
