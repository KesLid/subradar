import { getDb, withTransaction } from './database.js';
import { normalizeMonthlyPln } from '../config.js';
import { hashPassword, newId } from '../services/security.js';
import { writeAuditLog } from '../services/audit.js';

export const DEMO_ORG_ID = 'org_techforge_demo';
export const DEMO_ADMIN_EMAIL = 'cfo@techforge.pl';
export const DEMO_ADMIN_PASSWORD = 'DemoSubRadar2026!';

function daysFromToday(offsetDays: number): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + offsetDays);
  return d.toISOString().slice(0, 10);
}

export function seedDemoWorkspaceIfEmpty(): void {
  withTransaction(() => {
    const db = getDb();
    const existing = db
      .prepare('SELECT id FROM organizations WHERE id = ?')
      .get(DEMO_ORG_ID) as { id: string } | undefined;

    if (existing) {
      return;
    }

  // NIP 5261040828 passes official Polish modulo-11 NIP validation
  db.prepare(`
    INSERT INTO organizations (id, name, nip, industry, employee_count, fx_spread_pct, currency)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(
    DEMO_ORG_ID,
    'TechForge Sp. z o.o.',
    '5261040828',
    'Software House & Product Studio',
    68,
    4.1,
    'PLN'
  );

  const adminId = 'usr_demo_cfo';
  const financeId = 'usr_demo_fin';
  const itSecId = 'usr_demo_it';

  const insertUser = db.prepare(`
    INSERT INTO users (id, org_id, email, full_name, password_hash, role)
    VALUES (?, ?, ?, ?, ?, ?)
  `);

  insertUser.run(
    adminId,
    DEMO_ORG_ID,
    DEMO_ADMIN_EMAIL,
    'Marta Kowalczyk (CFO)',
    hashPassword(DEMO_ADMIN_PASSWORD),
    'ADMIN'
  );
  insertUser.run(
    financeId,
    DEMO_ORG_ID,
    'ksiegowosc@techforge.pl',
    'Tomasz Zieliński (Główny Księgowy)',
    hashPassword('FinanseSubRadar2026!'),
    'FINANCE'
  );
  insertUser.run(
    itSecId,
    DEMO_ORG_ID,
    'it@techforge.pl',
    'Krzysztof Nowak (Head of IT & Security)',
    hashPassword('SecuritySubRadar2026!'),
    'IT_SECURITY'
  );

  const subsSeed: Array<{
    id: string;
    vendor: string;
    category: string;
    dept: string;
    ownerName: string;
    ownerEmail: string;
    cycle: 'MONTHLY' | 'QUARTERLY' | 'ANNUAL';
    amount: number;
    currency: 'PLN' | 'USD' | 'EUR' | 'GBP';
    seatsPurchased: number;
    seatsActive: number;
    renewalOffsetDays: number;
    noticeDays: number;
    autoRenew: number;
    status: 'ACTIVE' | 'AT_RISK' | 'UNDER_REVIEW' | 'CANCELLED';
    shadowIt: number;
    payment: string;
    country: string;
    vat: 'KSEF_PL_23' | 'IMPORT_USLUG_UE' | 'IMPORT_USLUG_NON_UE';
    invoice: 'OK' | 'BRAK_FAKTURY' | 'DO_ROZLICZENIA';
    ksefRef: string | null;
    notes: string;
  }> = [
    {
      id: 'sub_aws',
      vendor: 'AWS EMEA SARL',
      category: 'Chmura i Infrastruktura',
      dept: 'Engineering',
      ownerName: 'Krzysztof Nowak',
      ownerEmail: 'it@techforge.pl',
      cycle: 'MONTHLY',
      amount: 2850,
      currency: 'EUR',
      seatsPurchased: 12,
      seatsActive: 11,
      renewalOffsetDays: 22,
      noticeDays: 14,
      autoRenew: 1,
      status: 'ACTIVE',
      shadowIt: 0,
      payment: 'Karta firmowa EUR',
      country: 'Luksemburg',
      vat: 'IMPORT_USLUG_UE',
      invoice: 'OK',
      ksefRef: null,
      notes: 'Brak Compute Savings Plan na środowisku staging — potencjał redukcji 24%.',
    },
    {
      id: 'sub_github',
      vendor: 'GitHub Enterprise Cloud',
      category: 'DevOps i Kod',
      dept: 'Engineering',
      ownerName: 'Paweł Wiśniewski',
      ownerEmail: 'pawel.w@techforge.pl',
      cycle: 'ANNUAL',
      amount: 11340,
      currency: 'USD',
      seatsPurchased: 45,
      seatsActive: 37,
      renewalOffsetDays: 72,
      noticeDays: 60,
      autoRenew: 1,
      status: 'AT_RISK',
      shadowIt: 0,
      payment: 'Karta firmowa PLN (spread FX)',
      country: 'USA',
      vat: 'IMPORT_USLUG_NON_UE',
      invoice: 'OK',
      ksefRef: null,
      notes: '60-dniowy okres wypowiedzenia! 8 licencji nieaktywnych od ponad 45 dni.',
    },
    {
      id: 'sub_figma',
      vendor: 'Figma Organization',
      category: 'Projektowanie i UX',
      dept: 'Design',
      ownerName: 'Anna Majewska',
      ownerEmail: 'anna.m@techforge.pl',
      cycle: 'ANNUAL',
      amount: 9720,
      currency: 'USD',
      seatsPurchased: 18,
      seatsActive: 11,
      renewalOffsetDays: 44,
      noticeDays: 30,
      autoRenew: 1,
      status: 'AT_RISK',
      shadowIt: 0,
      payment: 'Karta firmowa PLN (spread FX)',
      country: 'USA',
      vat: 'IMPORT_USLUG_NON_UE',
      invoice: 'DO_ROZLICZENIA',
      ksefRef: null,
      notes: 'Krytyczny termin wypowiedzenia za 14 dni. 7 kont z pełną edycją tylko przegląda pliki.',
    },
    {
      id: 'sub_hubspot',
      vendor: 'HubSpot Marketing & Sales Pro',
      category: 'CRM i Sprzedaż',
      dept: 'Sales',
      ownerName: 'Michał Dąbrowski',
      ownerEmail: 'michal.d@techforge.pl',
      cycle: 'ANNUAL',
      amount: 19200,
      currency: 'EUR',
      seatsPurchased: 12,
      seatsActive: 7,
      renewalOffsetDays: 82,
      noticeDays: 60,
      autoRenew: 1,
      status: 'AT_RISK',
      shadowIt: 0,
      payment: 'Przelew SEPA',
      country: 'Irlandia',
      vat: 'IMPORT_USLUG_UE',
      invoice: 'OK',
      ksefRef: null,
      notes: 'Klauzula +7% price uplift przy auto-odnowieniu. Wysoki potencjał negocjacyjny (25–35%).',
    },
    {
      id: 'sub_slack',
      vendor: 'Slack Pro',
      category: 'Komunikacja i Biuro',
      dept: 'Operations',
      ownerName: 'Krzysztof Nowak',
      ownerEmail: 'it@techforge.pl',
      cycle: 'ANNUAL',
      amount: 6144,
      currency: 'EUR',
      seatsPurchased: 64,
      seatsActive: 52,
      renewalOffsetDays: 68,
      noticeDays: 30,
      autoRenew: 1,
      status: 'UNDER_REVIEW',
      shadowIt: 0,
      payment: 'Karta firmowa PLN (spread FX)',
      country: 'Irlandia',
      vat: 'IMPORT_USLUG_UE',
      invoice: 'OK',
      ksefRef: null,
      notes: '12 kont dotyczy byłych współpracowników B2B oraz nieaktywnych kont gościnnych.',
    },
    {
      id: 'sub_datadog',
      vendor: 'Datadog Pro',
      category: 'Monitoring i Security',
      dept: 'Engineering',
      ownerName: 'Paweł Wiśniewski',
      ownerEmail: 'pawel.w@techforge.pl',
      cycle: 'MONTHLY',
      amount: 1480,
      currency: 'USD',
      seatsPurchased: 15,
      seatsActive: 12,
      renewalOffsetDays: 19,
      noticeDays: 14,
      autoRenew: 1,
      status: 'UNDER_REVIEW',
      shadowIt: 0,
      payment: 'Karta firmowa PLN (spread FX)',
      country: 'USA',
      vat: 'IMPORT_USLUG_NON_UE',
      invoice: 'DO_ROZLICZENIA',
      ksefRef: null,
      notes: 'Wzrost rachunku +28% w ostatnich 2 miesiącach przez niefiltrowane logi.',
    },
    {
      id: 'sub_linear',
      vendor: 'Linear Plus',
      category: 'Zarządzanie Projektami',
      dept: 'Engineering',
      ownerName: 'Paweł Wiśniewski',
      ownerEmail: 'pawel.w@techforge.pl',
      cycle: 'MONTHLY',
      amount: 448,
      currency: 'USD',
      seatsPurchased: 32,
      seatsActive: 30,
      renewalOffsetDays: 15,
      noticeDays: 7,
      autoRenew: 1,
      status: 'ACTIVE',
      shadowIt: 0,
      payment: 'Karta firmowa USD',
      country: 'USA',
      vat: 'IMPORT_USLUG_NON_UE',
      invoice: 'OK',
      ksefRef: null,
      notes: 'Główne narzędzie zespołów produktowych — dubluje się z Atlassian Jira.',
    },
    {
      id: 'sub_jira',
      vendor: 'Atlassian Jira Cloud',
      category: 'Zarządzanie Projektami',
      dept: 'Operations',
      ownerName: 'Karolina Kamińska',
      ownerEmail: 'karolina.k@techforge.pl',
      cycle: 'ANNUAL',
      amount: 5400,
      currency: 'USD',
      seatsPurchased: 45,
      seatsActive: 14,
      renewalOffsetDays: 55,
      noticeDays: 30,
      autoRenew: 1,
      status: 'AT_RISK',
      shadowIt: 0,
      payment: 'Karta firmowa PLN (spread FX)',
      country: 'Holandia',
      vat: 'IMPORT_USLUG_UE',
      invoice: 'OK',
      ksefRef: null,
      notes: 'Nakłada się z Linear! Tylko 14 z 45 osób logowało się w ostatnich 30 dniach.',
    },
    {
      id: 'sub_notion',
      vendor: 'Notion Business',
      category: 'Zarządzanie Wiedzą',
      dept: 'Operations',
      ownerName: 'Karolina Kamińska',
      ownerEmail: 'karolina.k@techforge.pl',
      cycle: 'ANNUAL',
      amount: 10800,
      currency: 'USD',
      seatsPurchased: 60,
      seatsActive: 43,
      renewalOffsetDays: 112,
      noticeDays: 30,
      autoRenew: 1,
      status: 'ACTIVE',
      shadowIt: 0,
      payment: 'Karta firmowa PLN (spread FX)',
      country: 'USA',
      vat: 'IMPORT_USLUG_NON_UE',
      invoice: 'OK',
      ksefRef: null,
      notes: '17 kont można zamienić z płatnych Memberów na darmowych Guests.',
    },
    {
      id: 'sub_openai',
      vendor: 'OpenAI ChatGPT Team',
      category: 'AI i LLM',
      dept: 'Marketing',
      ownerName: 'Jakub Lewandowski',
      ownerEmail: 'jakub.l@techforge.pl',
      cycle: 'MONTHLY',
      amount: 840,
      currency: 'USD',
      seatsPurchased: 28,
      seatsActive: 17,
      renewalOffsetDays: 11,
      noticeDays: 7,
      autoRenew: 1,
      status: 'UNDER_REVIEW',
      shadowIt: 1,
      payment: 'Karta działu Marketingu',
      country: 'USA',
      vat: 'IMPORT_USLUG_NON_UE',
      invoice: 'BRAK_FAKTURY',
      ksefRef: null,
      notes: 'Wykryte Shadow IT! Brak faktury VAT-UE za listopad i grudzień.',
    },
    {
      id: 'sub_anthropic',
      vendor: 'Anthropic Claude Team',
      category: 'AI i LLM',
      dept: 'Engineering',
      ownerName: 'Paweł Wiśniewski',
      ownerEmail: 'pawel.w@techforge.pl',
      cycle: 'MONTHLY',
      amount: 480,
      currency: 'USD',
      seatsPurchased: 16,
      seatsActive: 15,
      renewalOffsetDays: 18,
      noticeDays: 7,
      autoRenew: 1,
      status: 'ACTIVE',
      shadowIt: 0,
      payment: 'Karta firmowa USD',
      country: 'USA',
      vat: 'IMPORT_USLUG_NON_UE',
      invoice: 'OK',
      ksefRef: null,
      notes: 'Wysoka utylizacja w Engineeringu (94%).',
    },
    {
      id: 'sub_cursor',
      vendor: 'Cursor Business',
      category: 'AI i LLM',
      dept: 'Engineering',
      ownerName: 'Paweł Wiśniewski',
      ownerEmail: 'pawel.w@techforge.pl',
      cycle: 'MONTHLY',
      amount: 960,
      currency: 'USD',
      seatsPurchased: 24,
      seatsActive: 22,
      renewalOffsetDays: 14,
      noticeDays: 7,
      autoRenew: 1,
      status: 'ACTIVE',
      shadowIt: 0,
      payment: 'Karta firmowa USD',
      country: 'USA',
      vat: 'IMPORT_USLUG_NON_UE',
      invoice: 'DO_ROZLICZENIA',
      ksefRef: null,
      notes: 'IDE AI dla developerów — 2 licencje po zwolnionych osobach do odzyskania.',
    },
    {
      id: 'sub_adobe',
      vendor: 'Adobe Creative Cloud',
      category: 'Projektowanie i UX',
      dept: 'Design',
      ownerName: 'Anna Majewska',
      ownerEmail: 'anna.m@techforge.pl',
      cycle: 'ANNUAL',
      amount: 6912,
      currency: 'EUR',
      seatsPurchased: 8,
      seatsActive: 4,
      renewalOffsetDays: 49,
      noticeDays: 30,
      autoRenew: 1,
      status: 'AT_RISK',
      shadowIt: 0,
      payment: 'Karta firmowa PLN (spread FX)',
      country: 'Irlandia',
      vat: 'IMPORT_USLUG_UE',
      invoice: 'BRAK_FAKTURY',
      ksefRef: null,
      notes: 'Połowa licencji nieaktywna >40 dni. Brak pobranej faktury PDF z konsoli Adobe.',
    },
    {
      id: 'sub_canva',
      vendor: 'Canva Teams',
      category: 'Projektowanie i UX',
      dept: 'Marketing',
      ownerName: 'Jakub Lewandowski',
      ownerEmail: 'jakub.l@techforge.pl',
      cycle: 'MONTHLY',
      amount: 650,
      currency: 'PLN',
      seatsPurchased: 10,
      seatsActive: 6,
      renewalOffsetDays: 9,
      noticeDays: 7,
      autoRenew: 1,
      status: 'UNDER_REVIEW',
      shadowIt: 1,
      payment: 'Karta działu Marketingu',
      country: 'Australia',
      vat: 'IMPORT_USLUG_NON_UE',
      invoice: 'BRAK_FAKTURY',
      ksefRef: null,
      notes: 'Wykryte Shadow IT — dubluje się z Figma oraz Adobe Creative Cloud.',
    },
    {
      id: 'sub_vercel',
      vendor: 'Vercel Pro',
      category: 'Chmura i Infrastruktura',
      dept: 'Engineering',
      ownerName: 'Krzysztof Nowak',
      ownerEmail: 'it@techforge.pl',
      cycle: 'MONTHLY',
      amount: 420,
      currency: 'USD',
      seatsPurchased: 14,
      seatsActive: 9,
      renewalOffsetDays: 12,
      noticeDays: 7,
      autoRenew: 1,
      status: 'ACTIVE',
      shadowIt: 0,
      payment: 'Karta firmowa PLN (spread FX)',
      country: 'USA',
      vat: 'IMPORT_USLUG_NON_UE',
      invoice: 'BRAK_FAKTURY',
      ksefRef: null,
      notes: '5 osób nietechnicznych na płatnych seatach Vercel.',
    },
    {
      id: 'sub_cloudflare',
      vendor: 'Cloudflare Business',
      category: 'Chmura i Infrastruktura',
      dept: 'Security',
      ownerName: 'Krzysztof Nowak',
      ownerEmail: 'it@techforge.pl',
      cycle: 'MONTHLY',
      amount: 250,
      currency: 'USD',
      seatsPurchased: 5,
      seatsActive: 5,
      renewalOffsetDays: 25,
      noticeDays: 7,
      autoRenew: 1,
      status: 'ACTIVE',
      shadowIt: 0,
      payment: 'Karta firmowa USD',
      country: 'USA',
      vat: 'IMPORT_USLUG_NON_UE',
      invoice: 'DO_ROZLICZENIA',
      ksefRef: null,
      notes: 'WAF + DDoS + DNS dla aplikacji klienckich.',
    },
    {
      id: 'sub_sentry',
      vendor: 'Sentry Team',
      category: 'Monitoring i Security',
      dept: 'Engineering',
      ownerName: 'Paweł Wiśniewski',
      ownerEmail: 'pawel.w@techforge.pl',
      cycle: 'MONTHLY',
      amount: 290,
      currency: 'USD',
      seatsPurchased: 18,
      seatsActive: 14,
      renewalOffsetDays: 21,
      noticeDays: 7,
      autoRenew: 1,
      status: 'ACTIVE',
      shadowIt: 0,
      payment: 'Karta firmowa PLN (spread FX)',
      country: 'USA',
      vat: 'IMPORT_USLUG_NON_UE',
      invoice: 'BRAK_FAKTURY',
      ksefRef: null,
      notes: 'Brakująca faktura za bieżący okres — wymagana przed JPK_V7M.',
    },
    {
      id: 'sub_fakturownia',
      vendor: 'Fakturownia Max',
      category: 'Finanse i Księgowość',
      dept: 'Finance',
      ownerName: 'Tomasz Zieliński',
      ownerEmail: 'ksiegowosc@techforge.pl',
      cycle: 'ANNUAL',
      amount: 1788,
      currency: 'PLN',
      seatsPurchased: 6,
      seatsActive: 6,
      renewalOffsetDays: 165,
      noticeDays: 14,
      autoRenew: 1,
      status: 'ACTIVE',
      shadowIt: 0,
      payment: 'Przelew PLN',
      country: 'Polska',
      vat: 'KSEF_PL_23',
      invoice: 'OK',
      ksefRef: '5261040828-20261201-A91F32C10B-E4',
      notes: 'Integracja KSeF aktywna, faktura pobrana automatycznie.',
    },
  ];

  const insertSub = db.prepare(`
    INSERT INTO subscriptions (
      id, org_id, vendor_name, category, department, owner_name, owner_email,
      billing_cycle, amount_original, currency, amount_pln_monthly,
      seats_purchased, seats_active, renewal_date, notice_period_days,
      auto_renew, status, is_shadow_it, payment_method, vendor_country,
      vat_scheme, invoice_status, ksef_ref, contract_notes
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  for (const s of subsSeed) {
    insertSub.run(
      s.id,
      DEMO_ORG_ID,
      s.vendor,
      s.category,
      s.dept,
      s.ownerName,
      s.ownerEmail,
      s.cycle,
      s.amount,
      s.currency,
      normalizeMonthlyPln(s.amount, s.currency, s.cycle),
      s.seatsPurchased,
      s.seatsActive,
      daysFromToday(s.renewalOffsetDays),
      s.noticeDays,
      s.autoRenew,
      s.status,
      s.shadowIt,
      s.payment,
      s.country,
      s.vat,
      s.invoice,
      s.ksefRef,
      s.notes
    );
  }

  // Employees (including LEFT & OFFBOARDING holding zombie seats!)
  const employeesSeed = [
    { id: 'emp_1', name: 'Piotr Wójcik', email: 'piotr.wojcik@techforge.pl', dept: 'Engineering', title: 'Senior Backend Engineer', status: 'LEFT', offDate: daysFromToday(-38) },
    { id: 'emp_2', name: 'Magdalena Krawczyk', email: 'm.krawczyk@techforge.pl', dept: 'Sales', title: 'Account Executive', status: 'LEFT', offDate: daysFromToday(-24) },
    { id: 'emp_3', name: 'Bartosz Szymański', email: 'b.szymanski@techforge.pl', dept: 'Design', title: 'Product Designer', status: 'OFFBOARDING', offDate: daysFromToday(4) },
    { id: 'emp_4', name: 'Paweł Wiśniewski', email: 'pawel.w@techforge.pl', dept: 'Engineering', title: 'VP of Engineering', status: 'ACTIVE', offDate: null },
    { id: 'emp_5', name: 'Anna Majewska', email: 'anna.m@techforge.pl', dept: 'Design', title: 'Lead UX Designer', status: 'ACTIVE', offDate: null },
    { id: 'emp_6', name: 'Michał Dąbrowski', email: 'michal.d@techforge.pl', dept: 'Sales', title: 'Head of Sales', status: 'ACTIVE', offDate: null },
    { id: 'emp_7', name: 'Jakub Lewandowski', email: 'jakub.l@techforge.pl', dept: 'Marketing', title: 'Growth Manager', status: 'ACTIVE', offDate: null },
    { id: 'emp_8', name: 'Karolina Kamińska', email: 'karolina.k@techforge.pl', dept: 'Operations', title: 'Operations Lead', status: 'ACTIVE', offDate: null },
  ];

  const insertEmp = db.prepare(`
    INSERT INTO employees (id, org_id, full_name, email, department, job_title, status, offboarding_date)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const e of employeesSeed) {
    insertEmp.run(e.id, DEMO_ORG_ID, e.name, e.email, e.dept, e.title, e.status, e.offDate);
  }

  // License assignments (real zombie seats tied to LEFT/OFFBOARDING & inactive users!)
  const licensesSeed = [
    // Piotr Wójcik (LEFT 38 days ago — STILL holds 5 paid licenses!)
    { subId: 'sub_github', empId: 'emp_1', cost: 84, lastActive: daysFromToday(-41), status: 'INACTIVE_ZOMBIE' },
    { subId: 'sub_cursor', empId: 'emp_1', cost: 159, lastActive: daysFromToday(-39), status: 'INACTIVE_ZOMBIE' },
    { subId: 'sub_slack', empId: 'emp_1', cost: 34, lastActive: daysFromToday(-38), status: 'INACTIVE_ZOMBIE' },
    { subId: 'sub_datadog', empId: 'emp_1', cost: 392, lastActive: daysFromToday(-45), status: 'INACTIVE_ZOMBIE' },
    { subId: 'sub_notion', empId: 'emp_1', cost: 60, lastActive: daysFromToday(-50), status: 'INACTIVE_ZOMBIE' },
    // Magdalena Krawczyk (LEFT 24 days ago — STILL holds HubSpot, Slack, ChatGPT, Notion!)
    { subId: 'sub_hubspot', empId: 'emp_2', cost: 571, lastActive: daysFromToday(-27), status: 'INACTIVE_ZOMBIE' },
    { subId: 'sub_slack', empId: 'emp_2', cost: 34, lastActive: daysFromToday(-24), status: 'INACTIVE_ZOMBIE' },
    { subId: 'sub_openai', empId: 'emp_2', cost: 119, lastActive: daysFromToday(-30), status: 'INACTIVE_ZOMBIE' },
    { subId: 'sub_notion', empId: 'emp_2', cost: 60, lastActive: daysFromToday(-29), status: 'INACTIVE_ZOMBIE' },
    // Bartosz Szymański (OFFBOARDING in 4 days!)
    { subId: 'sub_figma', empId: 'emp_3', cost: 179, lastActive: daysFromToday(-2), status: 'ACTIVE' },
    { subId: 'sub_adobe', empId: 'emp_3', cost: 308, lastActive: daysFromToday(-18), status: 'ACTIVE' },
    { subId: 'sub_slack', empId: 'emp_3', cost: 34, lastActive: daysFromToday(-1), status: 'ACTIVE' },
    { subId: 'sub_canva', empId: 'emp_3', cost: 65, lastActive: daysFromToday(-36), status: 'INACTIVE_ZOMBIE' },
    // Active employees with some dormant zombie seats (>45d unused)
    { subId: 'sub_jira', empId: 'emp_4', cost: 40, lastActive: daysFromToday(-64), status: 'INACTIVE_ZOMBIE' },
    { subId: 'sub_github', empId: 'emp_4', cost: 84, lastActive: daysFromToday(-1), status: 'ACTIVE' },
    { subId: 'sub_anthropic', empId: 'emp_4', cost: 119, lastActive: daysFromToday(0), status: 'ACTIVE' },
    { subId: 'sub_figma', empId: 'emp_5', cost: 179, lastActive: daysFromToday(0), status: 'ACTIVE' },
    { subId: 'sub_adobe', empId: 'emp_5', cost: 308, lastActive: daysFromToday(-3), status: 'ACTIVE' },
    { subId: 'sub_hubspot', empId: 'emp_6', cost: 571, lastActive: daysFromToday(0), status: 'ACTIVE' },
    { subId: 'sub_figma', empId: 'emp_6', cost: 179, lastActive: daysFromToday(-72), status: 'INACTIVE_ZOMBIE' },
    { subId: 'sub_openai', empId: 'emp_7', cost: 119, lastActive: daysFromToday(-1), status: 'ACTIVE' },
    { subId: 'sub_canva', empId: 'emp_7', cost: 65, lastActive: daysFromToday(-2), status: 'ACTIVE' },
    { subId: 'sub_vercel', empId: 'emp_7', cost: 119, lastActive: daysFromToday(-88), status: 'INACTIVE_ZOMBIE' },
    { subId: 'sub_jira', empId: 'emp_8', cost: 40, lastActive: daysFromToday(-4), status: 'ACTIVE' },
    { subId: 'sub_notion', empId: 'emp_8', cost: 60, lastActive: daysFromToday(-1), status: 'ACTIVE' },
  ];

  const insertLic = db.prepare(`
    INSERT INTO license_assignments (id, org_id, subscription_id, employee_id, seat_cost_pln, last_active_at, status)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  for (const l of licensesSeed) {
    insertLic.run(newId('lic'), DEMO_ORG_ID, l.subId, l.empId, l.cost, l.lastActive, l.status);
  }

  // 12-month historical spend trend (realistic SaaS growth & recent optimization)
  const historySeed = [
    { month: '2026-01', total: 43200, shadow: 4100, fx: 1620, reclaimed: 0 },
    { month: '2026-02', total: 44800, shadow: 4500, fx: 1690, reclaimed: 0 },
    { month: '2026-03', total: 46100, shadow: 5200, fx: 1740, reclaimed: 850 },
    { month: '2026-04', total: 48900, shadow: 6100, fx: 1850, reclaimed: 1100 },
    { month: '2026-05', total: 50400, shadow: 6400, fx: 1910, reclaimed: 1450 },
    { month: '2026-06', total: 52800, shadow: 7100, fx: 2010, reclaimed: 1900 },
    { month: '2026-07', total: 54100, shadow: 6800, fx: 2040, reclaimed: 2400 },
    { month: '2026-08', total: 55900, shadow: 7200, fx: 2120, reclaimed: 2700 },
    { month: '2026-09', total: 58300, shadow: 7600, fx: 2210, reclaimed: 3100 },
    { month: '2026-10', total: 59700, shadow: 6900, fx: 2250, reclaimed: 3900 },
    { month: '2026-11', total: 61200, shadow: 5400, fx: 2180, reclaimed: 5200 },
    { month: '2026-12', total: 59850, shadow: 3993, fx: 2040, reclaimed: 6850 },
  ];

  const insertHist = db.prepare(`
    INSERT INTO spend_history (id, org_id, month_key, total_pln, shadow_it_pln, fx_loss_pln, reclaimed_pln)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  for (const h of historySeed) {
    insertHist.run(newId('his'), DEMO_ORG_ID, h.month, h.total, h.shadow, h.fx, h.reclaimed);
  }

  // Initial audit trail entries
  writeAuditLog({
    orgId: DEMO_ORG_ID,
    actorUserId: adminId,
    actorEmail: DEMO_ADMIN_EMAIL,
    action: 'ORG_INITIALIZED',
    resourceType: 'organization',
    resourceId: DEMO_ORG_ID,
    details: { company: 'TechForge Sp. z o.o.', nip: '5261040828' },
    ipAddress: '127.0.0.1',
    severity: 'INFO',
  });
  writeAuditLog({
    orgId: DEMO_ORG_ID,
    actorUserId: itSecId,
    actorEmail: 'it@techforge.pl',
    action: 'SHADOW_IT_FLAGGED',
    resourceType: 'subscription',
    resourceId: 'sub_openai',
    details: { vendor: 'OpenAI ChatGPT Team', source: 'Karta działu Marketingu' },
    ipAddress: '10.24.0.18',
    severity: 'WARN',
  });
  writeAuditLog({
    orgId: DEMO_ORG_ID,
    actorUserId: financeId,
    actorEmail: 'ksiegowosc@techforge.pl',
    action: 'VAT_UE_MISSING_ALERT',
    resourceType: 'accounting',
    resourceId: '2026-12',
    details: { missingCount: 5, deadline: 'JPK_V7M (25. dzień miesiąca)' },
    ipAddress: '10.24.0.42',
    severity: 'WARN',
  });
  });
}
