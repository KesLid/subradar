export type UserRole = 'ADMIN' | 'FINANCE' | 'IT_SECURITY' | 'VIEWER';

export interface User {
  id: string;
  orgId: string;
  email: string;
  fullName: string;
  role: UserRole;
}

export interface Organization {
  id: string;
  name: string;
  nip: string;
  industry: string;
  employee_count?: number;
  employeeCount?: number;
  fx_spread_pct?: number;
}

export interface NoticeInfo {
  renewalDate: string;
  noticeCutoffDate: string;
  daysUntilRenewal: number;
  daysUntilNoticeCutoff: number;
  urgency: 'EXPIRED_LOCKED' | 'CRITICAL' | 'WARNING' | 'SAFE';
}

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

export interface SubscriptionItem {
  id: string;
  vendor_name: string;
  category: string;
  department: string;
  owner_name: string;
  owner_email: string;
  billing_cycle: 'MONTHLY' | 'QUARTERLY' | 'ANNUAL';
  amount_original: number;
  currency: 'PLN' | 'USD' | 'EUR' | 'GBP';
  amount_pln_monthly: number;
  annualPln: number;
  seats_purchased: number;
  seats_active: number;
  utilizationPct: number;
  renewal_date: string;
  notice_period_days: number;
  auto_renew: boolean;
  status: 'ACTIVE' | 'AT_RISK' | 'UNDER_REVIEW' | 'CANCELLED';
  is_shadow_it: boolean;
  payment_method: string;
  vendor_country: string;
  vat_scheme: 'KSEF_PL_23' | 'IMPORT_USLUG_UE' | 'IMPORT_USLUG_NON_UE';
  invoice_status: 'OK' | 'BRAK_FAKTURY' | 'DO_ROZLICZENIA';
  ksef_ref: string | null;
  contract_notes: string;
  notice: NoticeInfo;
  benchmark: VendorBenchmark;
}

export interface DashboardSummary {
  kpis: {
    monthlySpendPln: number;
    annualRunRatePln: number;
    spendPerEmployeePln: number;
    activeSubscriptionsCount: number;
    totalSavingsOpportunityAnnualPln: number;
    reclaimedAnnualPln: number;
    savingsBreakdown: {
      unusedSeatsAnnualPln: number;
      negotiationAnnualPln: number;
      fxSpreadAnnualPln: number;
    };
    upcomingTrapsCount: number;
    zombieSeatsCount: number;
    shadowItCount: number;
    shadowItMonthlyPln: number;
    missingInvoicesCount: number;
  };
  byDepartment: Array<{ department: string; monthlyPln: number; toolsCount: number }>;
  byCurrency: Array<{ currency: string; monthlyPln: number; count: number }>;
  overlaps: Array<{
    category: string;
    vendors: string[];
    combinedMonthlyPln: number;
    estimatedConsolidationAnnualPln: number;
  }>;
  history: Array<{
    month_key: string;
    total_pln: number;
    shadow_it_pln: number;
    fx_loss_pln: number;
    reclaimed_pln: number;
  }>;
  alerts: Array<{
    id: string;
    type: 'RENEWAL_TRAP' | 'SHADOW_IT' | 'ZOMBIE_LICENSES' | 'VAT_MISSING' | 'OVERLAP';
    severity: 'CRITICAL' | 'HIGH' | 'MEDIUM';
    title: string;
    detail: string;
    impactPlnAnnual: number;
    targetTab: string;
  }>;
}

export interface EmployeeLicense {
  id: string;
  employee_id: string;
  subscription_id: string;
  seat_cost_pln: number;
  last_active_at: string | null;
  status: 'ACTIVE' | 'INACTIVE_ZOMBIE' | 'REVOKED';
  revoked_at: string | null;
  vendor_name: string;
  category: string;
}

export interface EmployeeItem {
  id: string;
  full_name: string;
  email: string;
  department: string;
  job_title: string;
  status: 'ACTIVE' | 'OFFBOARDING' | 'LEFT';
  offboarding_date: string | null;
  licenses: EmployeeLicense[];
  activeLicenseCount: number;
  monthlyCostPln: number;
  zombieSavingsMonthlyPln: number;
}

export interface DetectedVendor {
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

export interface CsvPreviewResponse {
  filename: string;
  bankFormat: string;
  rowsParsed: number;
  saasTransactionsMatched: number;
  totalDetectedPln: number;
  totalFxSpreadLossPln: number;
  shadowItCount: number;
  vendors: DetectedVendor[];
}

export type AppTab =
  | 'dashboard'
  | 'subscriptions'
  | 'renewals'
  | 'people'
  | 'import'
  | 'accounting'
  | 'security';
