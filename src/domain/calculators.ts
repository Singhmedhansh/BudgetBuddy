/**
 * Arithmetic behind the free public calculators at /tools. Pure functions, no I/O. Amounts are plain numbers in whatever
 * currency the reader chose; only the in-hand salary calculator is rupees-specific, because it applies Indian tax rules.
 * Every page that shows one of these numbers explains the formula next to it, so a reader can check it by hand.
 */

const round = (n: number) => Math.round(n);

/** A number from a form field: commas and spaces allowed, anything else, negative or non-finite becomes 0. */
export function parseAmount(raw: string | number | undefined): number {
  if (typeof raw === "number") return Number.isFinite(raw) && raw > 0 ? raw : 0;
  if (!raw) return 0;
  const n = Number(raw.replace(/[,\s\p{Sc}]/gu, ""));
  return Number.isFinite(n) && n > 0 ? n : 0;
}

/** Currencies the general calculators can show. The salary calculator stays in rupees because it applies Indian tax rules. */
export const CALC_CURRENCIES = [
  { code: "INR", label: "Indian rupee (₹)", locale: "en-IN" },
  { code: "USD", label: "US dollar ($)", locale: "en-US" },
  { code: "EUR", label: "Euro (€)", locale: "en-IE" },
  { code: "GBP", label: "British pound (£)", locale: "en-GB" },
  { code: "CAD", label: "Canadian dollar (CA$)", locale: "en-CA" },
  { code: "AUD", label: "Australian dollar (A$)", locale: "en-AU" },
  { code: "NZD", label: "New Zealand dollar (NZ$)", locale: "en-NZ" },
  { code: "SGD", label: "Singapore dollar (S$)", locale: "en-SG" },
  { code: "AED", label: "UAE dirham (AED)", locale: "en-AE" },
  { code: "ZAR", label: "South African rand (R)", locale: "en-ZA" },
  { code: "PHP", label: "Philippine peso (₱)", locale: "en-PH" },
  { code: "NGN", label: "Nigerian naira (₦)", locale: "en-NG" },
] as const;
export type CalcCurrency = (typeof CALC_CURRENCIES)[number]["code"];

export const isCalcCurrency = (c: string | null | undefined): c is CalcCurrency => CALC_CURRENCIES.some((x) => x.code === c);

/** A whole amount in the chosen currency, grouped the way people there write it: ₹12,34,567 or $1,234,567. */
export function formatAmount(n: number, currency: CalcCurrency = "INR"): string {
  if (currency === "INR") return formatInr(n);
  const def = CALC_CURRENCIES.find((x) => x.code === currency)!;
  return new Intl.NumberFormat(def.locale, { style: "currency", currency, maximumFractionDigits: 0, minimumFractionDigits: 0 }).format(round(n));
}

/** The short symbol shown next to a field, such as "₹" or "$". */
export function currencySymbol(currency: CalcCurrency): string {
  if (currency === "INR") return "₹";
  const def = CALC_CURRENCIES.find((x) => x.code === currency)!;
  const part = new Intl.NumberFormat(def.locale, { style: "currency", currency }).formatToParts(0).find((p) => p.type === "currency");
  return part?.value ?? currency;
}

/** A sensible starting currency from the browser's language, such as "en-GB" to GBP. Anything unknown is rupees. */
export function currencyForLocale(locale: string | undefined): CalcCurrency {
  const region = (locale ?? "").split(/[-_]/)[1]?.toUpperCase();
  const byRegion: Record<string, CalcCurrency> = {
    IN: "INR", US: "USD", GB: "GBP", CA: "CAD", AU: "AUD", NZ: "NZD", SG: "SGD", AE: "AED", ZA: "ZAR", PH: "PHP", NG: "NGN",
    IE: "EUR", DE: "EUR", FR: "EUR", ES: "EUR", IT: "EUR", NL: "EUR", BE: "EUR", AT: "EUR", PT: "EUR", FI: "EUR", GR: "EUR",
  };
  return (region && byRegion[region]) || "INR";
}

/** Indian digit grouping (1,23,45,678) with a rupee sign, no paise. */
export function formatInr(n: number): string {
  return `₹${round(n).toLocaleString("en-IN")}`;
}

// ───────────── EMI ─────────────

export type EmiResult = { emi: number; totalPaid: number; totalInterest: number };

/** Reducing-balance EMI: P × r × (1 + r)^n / ((1 + r)^n − 1), with r the monthly rate and n the number of months. */
export function emi(principal: number, annualRatePct: number, months: number): EmiResult {
  if (principal <= 0 || months <= 0) return { emi: 0, totalPaid: 0, totalInterest: 0 };
  const r = annualRatePct / 12 / 100;
  const payment = r === 0 ? principal / months : (principal * r * (1 + r) ** months) / ((1 + r) ** months - 1);
  const totalPaid = payment * months;
  return { emi: round(payment), totalPaid: round(totalPaid), totalInterest: round(totalPaid - principal) };
}

// ───────────── SIP ─────────────

export type SipResult = { invested: number; futureValue: number; gains: number };

/**
 * Future value of a monthly SIP paid at the start of each month at an assumed steady annual return:
 * P × ((1 + i)^n − 1) / i × (1 + i), with i the monthly rate. Real returns vary; this is an illustration, not a forecast.
 */
export function sip(monthly: number, annualReturnPct: number, years: number): SipResult {
  const n = round(years * 12);
  if (monthly <= 0 || n <= 0) return { invested: 0, futureValue: 0, gains: 0 };
  const i = annualReturnPct / 12 / 100;
  const fv = i === 0 ? monthly * n : monthly * (((1 + i) ** n - 1) / i) * (1 + i);
  const invested = monthly * n;
  return { invested: round(invested), futureValue: round(fv), gains: round(fv - invested) };
}

// ───────────── 50/30/20 ─────────────

export type SplitResult = { needs: number; wants: number; savings: number };

/** Split take-home pay by the given percentages (50/30/20 by default). Percentages that do not add to 100 are scaled. */
export function budgetSplit(takeHome: number, pct: { needs: number; wants: number; savings: number } = { needs: 50, wants: 30, savings: 20 }): SplitResult {
  const total = pct.needs + pct.wants + pct.savings;
  if (takeHome <= 0 || total <= 0) return { needs: 0, wants: 0, savings: 0 };
  const needs = round((takeHome * pct.needs) / total);
  const wants = round((takeHome * pct.wants) / total);
  return { needs, wants, savings: round(takeHome) - needs - wants };
}

// ───────────── Savings goal ─────────────

/**
 * Monthly amount needed to reach a goal in `months`, given what is already saved and an assumed annual return on
 * the savings (0 for a plain savings account estimate). Deposits are made at the end of each month.
 */
export function monthlyForGoal(goal: number, saved: number, months: number, annualReturnPct = 0): number {
  if (months <= 0) return 0;
  const r = annualReturnPct / 12 / 100;
  const grownSaved = saved * (1 + r) ** months;
  const remaining = goal - grownSaved;
  if (remaining <= 0) return 0;
  const payment = r === 0 ? remaining / months : (remaining * r) / ((1 + r) ** months - 1);
  return Math.ceil(payment);
}

// ───────────── Emergency fund ─────────────

export type EmergencyResult = { target: number; gap: number; monthsToReach: number | null };

/** Target = essential monthly costs × months of cover. Months to reach it at a given monthly saving, rounded up. */
export function emergencyFund(monthlyEssentials: number, monthsCover: number, saved: number, monthlySaving: number): EmergencyResult {
  const target = round(Math.max(0, monthlyEssentials) * Math.max(0, monthsCover));
  const gap = Math.max(0, target - Math.max(0, saved));
  const monthsToReach = gap === 0 ? 0 : monthlySaving > 0 ? Math.ceil(gap / monthlySaving) : null;
  return { target, gap, monthsToReach };
}

// ───────────── Student monthly budget ─────────────

export type BudgetLine = { label: string; amount: number };
export type StudentBudgetResult = { income: number; spending: number; left: number; perDay: number; lines: (BudgetLine & { share: number })[] };

/** Monthly income against itemised costs, with each line's share of spending and what is left per day of a 30-day month. */
export function studentBudget(income: number, lines: BudgetLine[]): StudentBudgetResult {
  const clean = lines.map((l) => ({ label: l.label, amount: Math.max(0, l.amount) }));
  const spending = clean.reduce((s, l) => s + l.amount, 0);
  const left = income - spending;
  return {
    income: round(income),
    spending: round(spending),
    left: round(left),
    perDay: left > 0 ? Math.floor(left / 30) : 0,
    lines: clean.map((l) => ({ ...l, share: spending > 0 ? Math.round((l.amount / spending) * 100) : 0 })),
  };
}

// ───────────── In-hand salary (India, new tax regime) ─────────────

/**
 * New tax regime for FY 2026-27 (AY 2027-28) as it stands after the February 2026 Budget, which left the rates unchanged
 * from FY 2025-26: slabs below, ₹75,000 standard deduction for salaried people, a section 87A rebate that brings tax to
 * nil up to ₹12 lakh of taxable income (with marginal relief just above it) and 4% health and education cess.
 * Surcharge (above ₹50 lakh) is not modelled, so the calculator caps taxable income at ₹50 lakh.
 */
export const NEW_REGIME = {
  year: "FY 2026-27",
  standardDeduction: 75_000,
  rebateLimit: 1_200_000,
  cessPct: 4,
  maxTaxable: 5_000_000,
  slabs: [
    { upTo: 400_000, ratePct: 0 },
    { upTo: 800_000, ratePct: 5 },
    { upTo: 1_200_000, ratePct: 10 },
    { upTo: 1_600_000, ratePct: 15 },
    { upTo: 2_000_000, ratePct: 20 },
    { upTo: 2_400_000, ratePct: 25 },
    { upTo: Infinity, ratePct: 30 },
  ],
} as const;

/** Income tax before cess on a taxable income under the new regime, after the 87A rebate and marginal relief. */
export function newRegimeTax(taxable: number): number {
  if (taxable <= 0) return 0;
  let tax = 0;
  let floor = 0;
  for (const s of NEW_REGIME.slabs) {
    if (taxable > floor) tax += ((Math.min(taxable, s.upTo) - floor) * s.ratePct) / 100;
    floor = s.upTo;
  }
  if (taxable <= NEW_REGIME.rebateLimit) return 0;
  // Marginal relief: tax may not exceed the income above the rebate limit.
  return Math.min(tax, taxable - NEW_REGIME.rebateLimit);
}

export type SalaryInput = {
  /** Annual cost to company in rupees. */
  ctc: number;
  /** Basic salary as a percentage of CTC (often 40–50%). */
  basicPct: number;
  /** Whether provident fund is deducted (12% of basic from the employee, and the employer's 12% sits inside CTC). */
  pf: boolean;
  /** Cap PF at 12% of ₹15,000 a month, as many employers do. */
  pfCapped: boolean;
  /** Professional tax for the year (Karnataka is ₹2,500 for most salaried people; some states have none). */
  professionalTax: number;
};

export type SalaryResult = {
  gross: number;
  employerPf: number;
  employeePf: number;
  professionalTax: number;
  taxable: number;
  incomeTax: number;
  cess: number;
  totalTax: number;
  inHandYearly: number;
  inHandMonthly: number;
  overCap: boolean;
};

export function inHandSalary(input: SalaryInput): SalaryResult {
  const ctc = Math.max(0, input.ctc);
  const basic = (ctc * Math.min(100, Math.max(0, input.basicPct))) / 100;
  const pfBase = input.pfCapped ? Math.min(basic, 15_000 * 12) : basic;
  const employerPf = input.pf ? round(pfBase * 0.12) : 0;
  const employeePf = employerPf;
  const gross = ctc - employerPf;
  const professionalTax = Math.max(0, input.professionalTax);
  // Under the new regime professional tax is not deductible; only the standard deduction applies to salary.
  const taxable = Math.max(0, gross - NEW_REGIME.standardDeduction);
  const overCap = taxable > NEW_REGIME.maxTaxable;
  const incomeTax = round(newRegimeTax(Math.min(taxable, NEW_REGIME.maxTaxable)));
  const cess = round((incomeTax * NEW_REGIME.cessPct) / 100);
  const totalTax = incomeTax + cess;
  const inHandYearly = round(gross - employeePf - professionalTax - totalTax);
  return { gross: round(gross), employerPf, employeePf, professionalTax, taxable: round(taxable), incomeTax, cess, totalTax, inHandYearly, inHandMonthly: round(inHandYearly / 12), overCap };
}
