import { sanitizeIcsText } from './security.js';

export interface VendorBenchmark {
  vendorKey: string;
  displayName: string;
  typicalDiscountMinPct: number;
  typicalDiscountMaxPct: number;
  standardNoticeDays: number;
  negotiationLeveragePl: string[];
  recommendedTimingDaysBefore: number;
  alternativeVendors: string[];
}

export const VENDOR_BENCHMARKS: VendorBenchmark[] = [
  {
    vendorKey: 'hubspot',
    displayName: 'HubSpot',
    typicalDiscountMinPct: 20,
    typicalDiscountMaxPct: 38,
    standardNoticeDays: 60,
    negotiationLeveragePl: [
      'HubSpot regularnie podnosi ceny przy auto-odnowieniu o 5–7% — zażądaj wpisania capu max 3% na 2 lata.',
      'Przy płatności rocznej z góry lub redukcji nieaktywnych kontaktów marketingowych można wynegocjować 25–35% rabatu.',
      'Wspomnij o analizie migracji do Pipedrive / Attio — zespoły retention w Dublinie mają dedykowaną pulę rabatów pod koniec kwartału.',
    ],
    recommendedTimingDaysBefore: 75,
    alternativeVendors: ['Pipedrive', 'Attio', 'Salesforce Essentials'],
  },
  {
    vendorKey: 'figma',
    displayName: 'Figma',
    typicalDiscountMinPct: 12,
    typicalDiscountMaxPct: 25,
    standardNoticeDays: 30,
    negotiationLeveragePl: [
      'Przeprowadź audyt miejsc Full Design vs Dev Mode vs Viewer — zwykle 30–40% kont nie potrzebuje płatnej edycji.',
      'Wyłącz automatyczne zatwierdzanie upgrade’ów (True-Up Lock) przed podpisaniem kolejnego okresu.',
    ],
    recommendedTimingDaysBefore: 45,
    alternativeVendors: ['Penpot', 'Framer'],
  },
  {
    vendorKey: 'github',
    displayName: 'GitHub Enterprise',
    typicalDiscountMinPct: 15,
    typicalDiscountMaxPct: 28,
    standardNoticeDays: 60,
    negotiationLeveragePl: [
      'Połącz negocjację GitHub Enterprise z Copilot Business w jednym pakiecie rocznym.',
      'Usuń nieaktywnych kontrybutorów (brak commitów >45 dni) przed odnowieniem puli licencji.',
    ],
    recommendedTimingDaysBefore: 75,
    alternativeVendors: ['GitLab Ultimate', 'Bitbucket'],
  },
  {
    vendorKey: 'slack',
    displayName: 'Slack',
    typicalDiscountMinPct: 15,
    typicalDiscountMaxPct: 30,
    standardNoticeDays: 30,
    negotiationLeveragePl: [
      'Slack stosuje politykę Fair Billing — żądaj kredytu za nieaktywne konta i rabatu przy przejściu na rozliczenie roczne.',
      'Porównanie z wliczonym w licencję Microsoft Teams jest najsilniejszym argumentem rabatowym dla Salesforce/Slack.',
    ],
    recommendedTimingDaysBefore: 50,
    alternativeVendors: ['Microsoft Teams', 'Google Chat', 'Mattermost'],
  },
  {
    vendorKey: 'datadog',
    displayName: 'Datadog',
    typicalDiscountMinPct: 22,
    typicalDiscountMaxPct: 40,
    standardNoticeDays: 30,
    negotiationLeveragePl: [
      'Wynegocjuj roczny commit z twardym limitem overage (on-demand w Datadog jest 1,5–2x droższy niż commit).',
      'Przenieś logi o niskim priorytecie do tańszego storage’u i zredukuj custom metrics — typowa oszczędność 30%+.',
    ],
    recommendedTimingDaysBefore: 60,
    alternativeVendors: ['Grafana Cloud', 'Better Stack', 'New Relic'],
  },
  {
    vendorKey: 'aws',
    displayName: 'Amazon Web Services (AWS)',
    typicalDiscountMinPct: 18,
    typicalDiscountMaxPct: 35,
    standardNoticeDays: 30,
    negotiationLeveragePl: [
      'Wdróż Compute Savings Plans (1-rok No Upfront daje ~28% rabatu bez ryzyka lock-in na konkretne instancje).',
      'Przy wydatkach >$100k/rok ubiegaj się o AWS EDP (Enterprise Discount Program) lub kredyty partnerskie APN.',
    ],
    recommendedTimingDaysBefore: 60,
    alternativeVendors: ['Google Cloud', 'Hetzner Cloud', 'OVHcloud'],
  },
  {
    vendorKey: 'atlassian',
    displayName: 'Atlassian (Jira / Confluence)',
    typicalDiscountMinPct: 10,
    typicalDiscountMaxPct: 22,
    standardNoticeDays: 30,
    negotiationLeveragePl: [
      'Kupno przez polskiego Gold/Platinum Solution Partnera często daje dodatkowy rabat i polską fakturę VAT w PLN bez spreadu FX.',
      'Skonsoliduj Jira z Linear — utrzymywanie dwóch trackerów to czysty koszt podwójny.',
    ],
    recommendedTimingDaysBefore: 45,
    alternativeVendors: ['Linear', 'YouTrack', 'Shortcut'],
  },
  {
    vendorKey: 'notion',
    displayName: 'Notion',
    typicalDiscountMinPct: 15,
    typicalDiscountMaxPct: 25,
    standardNoticeDays: 30,
    negotiationLeveragePl: [
      'Zmień rzadkich czytelników na darmowych gości (Guests) zamiast płatnych Member seats.',
      'Przy >50 licencjach zespół Enterprise daje rabat 15–20% oraz darmowy okres próbny Notion AI.',
    ],
    recommendedTimingDaysBefore: 45,
    alternativeVendors: ['Confluence', 'Slite', 'Outline'],
  },
  {
    vendorKey: 'adobe',
    displayName: 'Adobe Creative Cloud',
    typicalDiscountMinPct: 18,
    typicalDiscountMaxPct: 35,
    standardNoticeDays: 30,
    negotiationLeveragePl: [
      'Zamień pełne pakiety All Apps na Single App dla osób używających tylko Photoshopa lub Acrobat Pro.',
      'Polscy resellerzy VIP Select dają niższe stawki niż bezpośredni zakup kartą w EUR.',
    ],
    recommendedTimingDaysBefore: 45,
    alternativeVendors: ['Figma', 'Affinity Suite', 'Canva Teams'],
  },
  {
    vendorKey: 'openai',
    displayName: 'OpenAI (ChatGPT Team / Enterprise)',
    typicalDiscountMinPct: 10,
    typicalDiscountMaxPct: 20,
    standardNoticeDays: 30,
    negotiationLeveragePl: [
      'Sprawdź aktywność seatów — sporadyczni użytkownicy kosztują ułamek ceny przez API/wewnętrzny gateway zamiast $30/mc per seat.',
      'Ujednolić politykę AI w firmie (wybierz 1 główny standard zamiast opłacać równolegle ChatGPT, Claude i Gemini Team dla tych samych osób).',
    ],
    recommendedTimingDaysBefore: 30,
    alternativeVendors: ['Anthropic Claude Team', 'Google Workspace Gemini'],
  },
  {
    vendorKey: 'vercel',
    displayName: 'Vercel',
    typicalDiscountMinPct: 12,
    typicalDiscountMaxPct: 25,
    standardNoticeDays: 30,
    negotiationLeveragePl: [
      'Usuń z zespołu Vercel osoby nietechniczne (PM/marketing) — każdy seat to $20/mc bez potrzeby wdrażania kodu.',
      'Przenieś statyczne zasoby i proxy na Cloudflare, by uniknąć opłat za Fast Data Transfer overage.',
    ],
    recommendedTimingDaysBefore: 30,
    alternativeVendors: ['Cloudflare Pages', 'Coolify', 'Render'],
  },
  {
    vendorKey: 'sentry',
    displayName: 'Sentry',
    typicalDiscountMinPct: 15,
    typicalDiscountMaxPct: 30,
    standardNoticeDays: 30,
    negotiationLeveragePl: [
      'Ustaw rate limiting i filtrowanie szumowych błędów JS (boty/rozszerzenia przeglądarki) — zmniejsza zużycie eventów o 40–60%.',
    ],
    recommendedTimingDaysBefore: 30,
    alternativeVendors: ['GlitchTip', 'Better Stack', 'Highlight.io'],
  },
];

const VENDOR_ALIASES: Record<string, string[]> = {
  aws: ['amazon web services', 'aws'],
  atlassian: ['atlassian', 'jira', 'confluence'],
  openai: ['openai', 'chatgpt'],
  github: ['github'],
  hubspot: ['hubspot'],
  figma: ['figma'],
  slack: ['slack'],
  datadog: ['datadog'],
  notion: ['notion'],
  adobe: ['adobe'],
  vercel: ['vercel'],
  sentry: ['sentry'],
};

export function findVendorBenchmark(vendorName: string): VendorBenchmark {
  const lower = vendorName.trim().toLowerCase();
  const matched = VENDOR_BENCHMARKS.find((b) => {
    if (lower.includes(b.vendorKey)) return true;
    const aliases = VENDOR_ALIASES[b.vendorKey] ?? [];
    return aliases.some((alias) => lower.includes(alias));
  });
  if (matched) return matched;

  return {
    vendorKey: 'generic',
    displayName: vendorName,
    typicalDiscountMinPct: 10,
    typicalDiscountMaxPct: 20,
    standardNoticeDays: 30,
    negotiationLeveragePl: [
      'Zażądaj usunięcia klauzuli cichego auto-odnowienia (silent auto-renewal) oraz limitu podwyżki cen (price cap max 3–5%).',
      'Zaproponuj płatność roczną w zamian za rabat 12–20% po uprzednim obcięciu nieaktywnych licencji.',
    ],
    recommendedTimingDaysBefore: 45,
    alternativeVendors: [],
  };
}

export interface NoticeCalculation {
  renewalDate: string;
  noticeCutoffDate: string;
  daysUntilRenewal: number;
  daysUntilNoticeCutoff: number;
  urgency: 'EXPIRED_LOCKED' | 'CRITICAL' | 'WARNING' | 'SAFE';
}

export function calculateNoticeWindow(
  renewalDateIso: string,
  noticePeriodDays: number,
  nowDate: Date = new Date()
): NoticeCalculation {
  const todayUtc = new Date(
    Date.UTC(nowDate.getUTCFullYear(), nowDate.getUTCMonth(), nowDate.getUTCDate())
  );
  const safeNoticeDays = Number.isFinite(noticePeriodDays) ? Math.max(0, Math.round(noticePeriodDays)) : 0;
  const parsedRenewal = new Date(`${renewalDateIso.slice(0, 10)}T00:00:00Z`);
  const renewal = Number.isNaN(parsedRenewal.getTime()) ? todayUtc : parsedRenewal;
  const cutoff = new Date(renewal.getTime() - safeNoticeDays * 86_400_000);

  const daysUntilRenewal = Math.ceil((renewal.getTime() - todayUtc.getTime()) / 86_400_000);
  const daysUntilNoticeCutoff = Math.ceil((cutoff.getTime() - todayUtc.getTime()) / 86_400_000);

  let urgency: NoticeCalculation['urgency'] = 'SAFE';
  if (daysUntilNoticeCutoff < 0) {
    urgency = 'EXPIRED_LOCKED';
  } else if (daysUntilNoticeCutoff <= 21) {
    urgency = 'CRITICAL';
  } else if (daysUntilNoticeCutoff <= 60) {
    urgency = 'WARNING';
  }

  return {
    renewalDate: renewal.toISOString().slice(0, 10),
    noticeCutoffDate: cutoff.toISOString().slice(0, 10),
    daysUntilRenewal,
    daysUntilNoticeCutoff,
    urgency,
  };
}

export interface LetterParams {
  companyName: string;
  companyNip: string;
  senderName: string;
  senderEmail: string;
  vendorName: string;
  renewalDate: string;
  noticeCutoffDate: string;
  seatsPurchased: number;
  seatsActive: number;
  annualSpendPln: number;
  currency: string;
  targetDiscountPct: number;
  mode: 'NEGOTIATE' | 'CANCEL_AUTO_RENEW';
  language: 'PL' | 'EN';
}

export function generateContractLetter(p: LetterParams): {
  subject: string;
  body: string;
  estimatedAnnualSavingsPln: number;
} {
  const targetSeats = Math.max(1, p.seatsActive);
  const seatReductionRatio =
    p.seatsPurchased > targetSeats ? (p.seatsPurchased - targetSeats) / p.seatsPurchased : 0;
  const combinedSavingsPct = Math.min(0.6, p.targetDiscountPct / 100 + seatReductionRatio * 0.65);
  const estimatedAnnualSavingsPln = Math.round(p.annualSpendPln * combinedSavingsPct);

  if (p.mode === 'CANCEL_AUTO_RENEW') {
    if (p.language === 'EN') {
      return {
        subject: `Formal Notice of Non-Renewal / Opt-Out of Auto-Renewal — ${p.vendorName} (${p.companyName})`,
        body: `Dear ${p.vendorName} Account & Billing Team,

On behalf of ${p.companyName} (EU VAT / NIP: PL${p.companyNip}), please accept this message as our formal written notice of non-renewal and opt-out of automatic renewal for our active ${p.vendorName} subscription ahead of the ${p.noticeCutoffDate} notice deadline (current term ends ${p.renewalDate}).

We are currently conducting our annual SaaS vendor and license utilization review (current active utilization: ${p.seatsActive} of ${p.seatsPurchased} seats). Please:
1. Confirm receipt of this non-renewal notice in writing and disable automatic renewal on our account immediately.
2. Confirm that no automatic charges will be processed on or after ${p.renewalDate}.
3. Should you wish to propose a revised commercial offer aligned with our actual usage (${targetSeats} active seats) and a competitive multi-year discount (${p.targetDiscountPct}% off list price), we remain open to reviewing a written proposal prior to ${p.renewalDate}.

Kind regards,
${p.senderName}
${p.companyName} | NIP: PL${p.companyNip}
${p.senderEmail}`,
        estimatedAnnualSavingsPln: Math.round(p.annualSpendPln),
      };
    }

    return {
      subject: `Wypowiedzenie automatycznego przedłużenia umowy — ${p.vendorName} (${p.companyName})`,
      body: `Szanowni Państwo,

Działając w imieniu ${p.companyName} (NIP: ${p.companyNip}), niniejszym składamy formalne oświadczenie o rezygnacji z automatycznego przedłużenia (opt-out auto-renewal) naszej subskrypcji ${p.vendorName}, z zachowaniem umownego terminu wypowiedzenia upływającego dnia ${p.noticeCutoffDate} (koniec bieżącego okresu rozliczeniowego: ${p.renewalDate}).

Prosimy o:
1. Pisemne potwierdzenie przyjęcia wypowiedzenia oraz wyłączenia automatycznego odnowienia subskrypcji.
2. Potwierdzenie, że po dniu ${p.renewalDate} nie zostaną pobrane żadne kolejne opłaty z podpiętej metody płatności.
3. W przypadku chęci przedstawienia zaktualizowanej oferty dostosowanej do naszego realnego wykorzystania (${targetSeats < p.seatsPurchased ? `${targetSeats} aktywnych licencji zamiast ${p.seatsPurchased}` : `${targetSeats} aktywnych licencji`}) oraz rabatu odnowieniowego na poziomie ${p.targetDiscountPct}%, prosimy o przesłanie propozycji przed końcem okresu umowy.

Z poważaniem,
${p.senderName}
${p.companyName} | NIP: ${p.companyNip}
${p.senderEmail}`,
      estimatedAnnualSavingsPln: Math.round(p.annualSpendPln),
    };
  }

  // NEGOTIATE mode
  if (p.language === 'EN') {
    return {
      subject: `Upcoming Renewal Discussion & Commercial Proposal Request — ${p.vendorName} (${p.companyName})`,
      body: `Hi ${p.vendorName} Account Team,

We are reviewing our upcoming ${p.vendorName} renewal scheduled for ${p.renewalDate} (notice cutoff: ${p.noticeCutoffDate}) as part of our annual IT procurement cycle at ${p.companyName} (VAT ID: PL${p.companyNip}).

Our internal telemetry shows ${p.seatsActive} active users out of ${p.seatsPurchased} provisioned seats. We are evaluating both a rightsized renewal with ${p.vendorName} and alternative solutions on the market.

To secure internal CFO approval for another annual commitment ahead of our ${p.noticeCutoffDate} cutoff, we are looking for a revised proposal covering:
1. Right-sizing our license count to ${targetSeats} active seats (or flexible ramp pricing).
2. A ${p.targetDiscountPct}% renewal discount aligned with current CEE / European SaaS market benchmarks.
3. Removal of the silent auto-renewal clause and a contractual 3% annual uplift cap.
4. Direct EUR/PLN invoicing (bank transfer) with compliant EU VAT reverse-charge invoice delivery.

Please send an updated quote by the end of this week so we can finalize our decision ahead of the notice deadline.

Best regards,
${p.senderName}
${p.companyName} | VAT: PL${p.companyNip}
${p.senderEmail}`,
      estimatedAnnualSavingsPln,
    };
  }

  return {
    subject: `Negocjacja warunków odnowienia umowy — ${p.vendorName} (${p.companyName})`,
    body: `Dzień dobry,

W związku ze zbliżającym się terminem odnowienia subskrypcji ${p.vendorName} (${p.renewalDate}, termin decyzji do ${p.noticeCutoffDate}), prowadzimy w ${p.companyName} (NIP: ${p.companyNip}) przegląd budżetu narzędzi SaaS i optymalizację wykorzystania licencji.

Z naszego audytu wynika, że z ${p.seatsPurchased} wykupionych licencji aktywnie korzysta ${p.seatsActive} osób. Abyśmy mogli zatwierdzić przedłużenie współpracy na kolejny rok i uniknąć migracji do alternatywnych rozwiązań, prosimy o przygotowanie zaktualizowanej oferty uwzględniającej:
1. Dopasowanie liczby licencji do realnego zużycia (${targetSeats} stanowisk).
2. Rabat odnowieniowy na poziomie ${p.targetDiscountPct}% zgodny z aktualnymi benchmarkami rynkowymi.
3. Wykreślenie klauzuli cichego auto-odnowienia oraz gwarancję braku podwyżki ceny powyżej 3% r/r.
4. Rozliczenie na podstawie faktury VAT (przelew) bez konieczności obciążania karty z kosztem przewalutowania.

Prosimy o przesłanie propozycji w tym tygodniu, przed upływem naszego terminu decyzyjnego (${p.noticeCutoffDate}).

Pozdrawiam,
${p.senderName}
${p.companyName} | NIP: ${p.companyNip}
${p.senderEmail}`,
    estimatedAnnualSavingsPln,
  };
}

export function generateRenewalIcs(events: Array<{
  id: string;
  vendorName: string;
  renewalDate: string;
  noticeCutoffDate: string;
  annualPln: number;
  ownerName: string;
}>): string {
  const nowStamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//SubRadar//Renewal Shield PL//PL',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
  ];

  for (const ev of events) {
    const dtStartDate = new Date(`${ev.noticeCutoffDate.slice(0, 10)}T00:00:00Z`);
    const safeStart = Number.isNaN(dtStartDate.getTime()) ? new Date() : dtStartDate;
    const dtEndDate = new Date(safeStart.getTime() + 86_400_000);
    const dtStart = safeStart.toISOString().slice(0, 10).replace(/-/g, '');
    const dtEnd = dtEndDate.toISOString().slice(0, 10).replace(/-/g, '');
    const safeUid = ev.id.replace(/[^A-Za-z0-9._-]/g, '_') || 'event';
    const summary = sanitizeIcsText(
      `[SubRadar] TERMIN WYPOWIEDZENIA: ${ev.vendorName} (${Math.round(ev.annualPln)} PLN/rok)`
    );
    const desc = sanitizeIcsText(
      `Ostateczny dzień na złożenie wypowiedzenia lub negocjację przed auto-odnowieniem (${ev.renewalDate}). Właściciel: ${ev.ownerName}.`
    );

    lines.push(
      'BEGIN:VEVENT',
      `UID:${safeUid}@subradar.pl`,
      `DTSTAMP:${nowStamp}`,
      `DTSTART;VALUE=DATE:${dtStart}`,
      `DTEND;VALUE=DATE:${dtEnd}`,
      `SUMMARY:${summary}`,
      `DESCRIPTION:${desc}`,
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      'TRIGGER:-P7D',
      'DESCRIPTION:7 dni do terminu wypowiedzenia umowy SaaS',
      'END:VALARM',
      'END:VEVENT'
    );
  }

  lines.push('END:VCALENDAR');
  return `${lines.join('\r\n')}\r\n`;
}
