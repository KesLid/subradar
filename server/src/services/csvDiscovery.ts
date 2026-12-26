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

function parsePolishNumber(raw: string): number {
  const cleaned = raw
    .replace(/[^\d,.-]/g, '')
    .replace(/\s+/g, '');
  if (!cleaned) return 0;
  // Handle European comma decimal e.g. -1234,56
  const normalized =
    cleaned.includes(',') && (!cleaned.includes('.') || cleaned.lastIndexOf(',') > cleaned.lastIndexOf('.'))
      ? cleaned.replace(/\./g, '').replace(',', '.')
      : cleaned.replace(/,/g, '');
  const val = Number.parseFloat(normalized);
  return Number.isFinite(val) ? Math.abs(val) : 0;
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

  const headerLine = normalizedLines[0] ?? '';
  const delimiter = headerLine.split(';').length > headerLine.split(',').length ? ';' : ',';
  const headers = splitCsvLine(headerLine, delimiter).map((h) => h.toLowerCase());

  let bankFormat = 'Uniwersalny CSV';
  if (headers.some((h) => h.includes('data księgowania') || h.includes('opis operacji'))) {
    bankFormat = 'mBank / ING / PKO BP (PL)';
  } else if (headers.some((h) => h.includes('started date') || h.includes('completed date'))) {
    bankFormat = 'Revolut Business';
  } else if (headers.some((h) => h.includes('merchant') && h.includes('charged_pln'))) {
    bankFormat = 'SubRadar / Karta Firmowa CSV';
  }

  const findCol = (candidates: string[], fallback: number): number => {
    for (const candidate of candidates) {
      const idx = headers.findIndex((h) => h.includes(candidate));
      if (idx >= 0) return idx;
    }
    return fallback;
  };

  const dateIdx = findCol(['data', 'date'], 0);
  const descIdx = findCol(['opis', 'tytuł', 'merchant', 'description', 'kontrahent', 'vendor'], 1);
  const amountOrigIdx = findCol(['kwota_orig', 'original', 'amount_orig', 'kwota waluta'], -1);
  const currencyIdx = findCol(['waluta', 'currency'], -1);
  const amountPlnIdx = findCol(['charged_pln', 'kwota_pln', 'kwota', 'amount', 'obciążenie'], 2);

  const existingLower = existingVendorNames.map((n) => n.toLowerCase());
  const byVendor = new Map<string, DetectedVendorCharge>();

  let rowsParsed = 0;
  let saasTransactionsMatched = 0;

  for (let i = 1; i < normalizedLines.length; i++) {
    const cols = splitCsvLine(normalizedLines[i] ?? '', delimiter);
    if (cols.length < 2) continue;
    rowsParsed++;

    const rawDate = (cols[dateIdx] ?? '').slice(0, 10) || new Date().toISOString().slice(0, 10);
    const description = cols[descIdx] ?? cols.join(' ');
    const fp = SAAS_FINGERPRINTS.find((f) => f.pattern.test(description));
    if (!fp) continue;

    saasTransactionsMatched++;

    const rawCurr = (currencyIdx >= 0 ? cols[currencyIdx] : 'PLN')?.toUpperCase().trim() || 'PLN';
    const currency: 'PLN' | 'USD' | 'EUR' | 'GBP' =
      rawCurr === 'USD' || rawCurr === 'EUR' || rawCurr === 'GBP' ? rawCurr : 'PLN';

    const chargedPlnRaw = parsePolishNumber(cols[amountPlnIdx] ?? '0');
    const origRaw =
      amountOrigIdx >= 0 ? parsePolishNumber(cols[amountOrigIdx] ?? '0') : chargedPlnRaw;

    const originalAmount =
      amountOrigIdx >= 0 && origRaw > 0
        ? origRaw
        : currency === 'PLN'
          ? chargedPlnRaw
          : Math.round((chargedPlnRaw / (NBP_FX_RATES[currency] ?? 1)) * 100) / 100;

    const nbpFairPln = toPln(originalAmount, currency);
    const chargedPln = chargedPlnRaw > 0 ? chargedPlnRaw : nbpFairPln;
    const fxSpreadLossPln =
      currency !== 'PLN' && chargedPln > nbpFairPln
        ? Math.round((chargedPln - nbpFairPln) * 100) / 100
        : 0;

    const alreadyTracked = existingLower.some(
      (ex) =>
        ex.includes(fp.vendorName.toLowerCase().split(' ')[0] ?? '') ||
        fp.vendorName.toLowerCase().includes(ex.split(' ')[0] ?? '')
    );

    const existing = byVendor.get(fp.vendorName);
    if (existing) {
      existing.occurrences += 1;
      existing.originalAmount = originalAmount;
      existing.chargedPln = chargedPln;
      existing.nbpFairPln = nbpFairPln;
      existing.fxSpreadLossPln = Math.round((existing.fxSpreadLossPln + fxSpreadLossPln) * 100) / 100;
      if (rawDate > existing.lastDate) existing.lastDate = rawDate;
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
