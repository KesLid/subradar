import { describe, expect, it } from 'vitest';
import { calculateNoticeWindow, generateContractLetter, generateRenewalIcs } from '../src/services/benchmarks.js';
import { analyzeBankCsv, SAMPLE_POLISH_BANK_CSV } from '../src/services/csvDiscovery.js';
import {
  hashPassword,
  sanitizeCsvCell,
  sanitizeIcsText,
  validatePolishNip,
  verifyPassword,
} from '../src/services/security.js';

describe('Security & Cryptographic Utilities', () => {
  it('hashes passwords with unique per-user salts and verifies in constant time', () => {
    const h1 = hashPassword('SilneHaslo2026!');
    const h2 = hashPassword('SilneHaslo2026!');
    expect(h1).not.toEqual(h2);
    expect(verifyPassword('SilneHaslo2026!', h1)).toBe(true);
    expect(verifyPassword('ZleHaslo2026!', h1)).toBe(false);
    expect(verifyPassword('SilneHaslo2026!', 'tampered$hash')).toBe(false);
  });

  it('validates Polish NIP using official modulo-11 checksum', () => {
    expect(validatePolishNip('5261040828')).toBe(true);
    expect(validatePolishNip('526-104-08-28')).toBe(true);
    expect(validatePolishNip('5261040829')).toBe(false);
    expect(validatePolishNip('1234567890')).toBe(false);
    expect(validatePolishNip('abc')).toBe(false);
  });

  it('neutralizes CSV Formula Injection payloads on export', () => {
    expect(sanitizeCsvCell('=CMD|\' /C calc\'!A0')).toBe(`"'=CMD|' /C calc'!A0"`);
    expect(sanitizeCsvCell('+1+1')).toBe(`"'+1+1"`);
    expect(sanitizeCsvCell('-2+3')).toBe(`"'-2+3"`);
    expect(sanitizeCsvCell('@SUM(A1:A5)')).toBe(`"'@SUM(A1:A5)"`);
    expect(sanitizeCsvCell('Normalna "Firma" Sp. z o.o.')).toBe(`"Normalna ""Firma"" Sp. z o.o."`);
  });

  it('sanitizes CRLF injection in RFC 5545 .ics calendar exports', () => {
    const safe = sanitizeIcsText('Vendor\r\nSUMMARY:Injected');
    expect(safe).not.toContain('\r');
    expect(safe).not.toContain('\n');
    expect(safe).toContain('\\n');

    const ics = generateRenewalIcs([
      {
        id: 'sub_1',
        vendorName: 'HubSpot',
        renewalDate: '2027-03-01',
        noticeCutoffDate: '2027-01-01',
        annualPln: 82000,
        ownerName: 'Jan Kowalski',
      },
    ]);
    expect(ics).toContain('BEGIN:VCALENDAR');
    expect(ics).toContain('DTSTART;VALUE=DATE:20270101');
    expect(ics).toContain('END:VCALENDAR');
  });
});

describe('Domain Engines: Notice Windows, Benchmarks & Bank CSV Discovery', () => {
  it('computes notice cutoff urgency buckets accurately', () => {
    const fixedNow = new Date('2026-12-26T00:00:00Z');
    const critical = calculateNoticeWindow('2027-02-05', 30, fixedNow);
    expect(critical.noticeCutoffDate).toBe('2027-01-06');
    expect(critical.daysUntilNoticeCutoff).toBe(11);
    expect(critical.urgency).toBe('CRITICAL');

    const locked = calculateNoticeWindow('2027-01-10', 30, fixedNow);
    expect(locked.urgency).toBe('EXPIRED_LOCKED');

    const safe = calculateNoticeWindow('2027-06-01', 30, fixedNow);
    expect(safe.urgency).toBe('SAFE');
  });

  it('generates customized PL and EN contract negotiation & cancellation letters', () => {
    const enLetter = generateContractLetter({
      companyName: 'TechForge Sp. z o.o.',
      companyNip: '5261040828',
      senderName: 'Marta Kowalczyk',
      senderEmail: 'cfo@techforge.pl',
      vendorName: 'HubSpot',
      renewalDate: '2027-03-15',
      noticeCutoffDate: '2027-01-14',
      seatsPurchased: 12,
      seatsActive: 7,
      annualSpendPln: 82000,
      currency: 'EUR',
      targetDiscountPct: 30,
      mode: 'NEGOTIATE',
      language: 'EN',
    });
    expect(enLetter.subject).toContain('HubSpot');
    expect(enLetter.body).toContain('PL5261040828');
    expect(enLetter.estimatedAnnualSavingsPln).toBeGreaterThan(20000);
  });

  it('parses Polish bank CSV, detects Shadow IT, ignores non-SaaS rows, and quantifies FX spread loss', () => {
    const result = analyzeBankCsv(SAMPLE_POLISH_BANK_CSV, ['AWS EMEA SARL', 'Datadog Pro']);
    expect(result.rowsParsed).toBe(15);
    // Zabka, Orlen, PKP are non-SaaS and must be ignored
    expect(result.saasTransactionsMatched).toBe(12);
    expect(result.shadowItCount).toBeGreaterThanOrEqual(5);
    expect(result.totalFxSpreadLossPln).toBeGreaterThan(500);
    const aws = result.vendors.find((v) => v.vendorName.includes('AWS'));
    expect(aws?.alreadyTracked).toBe(true);
    const midjourney = result.vendors.find((v) => v.vendorName.includes('Midjourney'));
    expect(midjourney?.isShadowItCandidate).toBe(true);
  });
});
