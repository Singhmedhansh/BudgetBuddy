import { NEW_REGIME, budgetSplit, formatInr, inHandSalary, type SalaryResult } from "@/domain/calculators";

/**
 * One page per CTC that people search for ("10 LPA in hand salary"), built from the same in-hand salary maths as
 * the calculator, so every figure on these pages is the calculator's own answer for that CTC. The assumptions are
 * the calculator's defaults: basic pay at 50% of CTC, full PF on basic, ₹2,500 professional tax, new regime.
 */
export const SALARY_LPAS = [
  3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 32, 35, 40, 45, 50,
] as const;

/** Date the figures on these pages were last checked against the tax rules. Used as the sitemap's lastmod. */
export const SALARY_PAGES_UPDATED = "2026-12-26";

export const DEFAULT_ASSUMPTIONS = { basicPct: 50, pf: true, pfCapped: false, professionalTax: 2_500 } as const;

export type SalaryPage = {
  lpa: number;
  slug: string;
  ctc: number;
  title: string;
  h1: string;
  description: string;
  result: SalaryResult;
  /** The same CTC with PF capped at ₹1,800 a month, which many employers use. */
  capped: SalaryResult;
  /** 50/30/20 split of the monthly in-hand pay. */
  split: { needs: number; wants: number; savings: number };
  faqs: { q: string; a: string }[];
};

export const salarySlug = (lpa: number) => `${lpa}-lpa-in-hand-salary`;

/** "₹10 lakh" for whole lakhs. */
const lakh = (lpa: number) => `₹${lpa} lakh`;

export function salaryPage(lpa: number): SalaryPage {
  const ctc = lpa * 100_000;
  const result = inHandSalary({ ctc, ...DEFAULT_ASSUMPTIONS });
  const capped = inHandSalary({ ctc, ...DEFAULT_ASSUMPTIONS, pfCapped: true });
  const s = budgetSplit(result.inHandMonthly);
  const split = { needs: s.needs, wants: s.wants, savings: s.savings };
  const monthly = formatInr(result.inHandMonthly);
  const noTax = result.totalTax === 0;
  const taxLine = noTax
    ? "no income tax"
    : `${formatInr(result.totalTax)} a year in tax`;

  const faqs = [
    {
      q: `What is the in-hand salary for ${lpa} LPA?`,
      a: `About ${monthly} a month, or ${formatInr(result.inHandYearly)} a year, under the new tax regime in ${NEW_REGIME.year}. That assumes basic pay at 50% of CTC, PF of 12% of basic from you and your employer, and ₹2,500 a year of professional tax.`,
    },
    {
      q: `How much tax do I pay on ${lpa} LPA?`,
      a: noTax
        ? `None under the new regime. Your taxable income after the ₹75,000 standard deduction is ${formatInr(result.taxable)}, and the section 87A rebate brings tax to nil up to ₹12 lakh.`
        : `About ${formatInr(result.totalTax)} a year, which is ${formatInr(result.incomeTax)} of income tax plus ${formatInr(result.cess)} of 4% cess, on taxable income of ${formatInr(result.taxable)}.`,
    },
    {
      q: `What if my employer caps PF at ₹1,800 a month?`,
      a: `Then less goes to PF and more reaches your bank: about ${formatInr(capped.inHandMonthly)} a month instead of ${monthly}. Your offer letter or payslip says which your employer uses.`,
    },
    {
      q: `How much could I save from ${lpa} LPA?`,
      a: `With the 50/30/20 rule, ${monthly} a month splits into ${formatInr(split.needs)} for needs, ${formatInr(split.wants)} for wants and ${formatInr(split.savings)} for savings. The [budget calculator](/tools/budget-calculator?c=INR&pay=${result.inHandMonthly}) lets you change the split.`,
    },
  ];

  return {
    lpa,
    slug: salarySlug(lpa),
    ctc,
    title: `${lpa} LPA In-Hand Salary: ${monthly} a Month (${NEW_REGIME.year})`,
    h1: `${lpa} LPA in-hand salary`,
    description: `On a CTC of ${lakh(lpa)}, take-home pay is about ${monthly} a month under the new regime, with ${taxLine}. See every deduction.`,
    result,
    capped,
    split,
    faqs,
  };
}

export const SALARY_PAGES: SalaryPage[] = SALARY_LPAS.map(salaryPage);

export const salaryPageBySlug = (slug: string) => SALARY_PAGES.find((p) => p.slug === slug);

/** The pages either side of this one, for links between neighbouring salaries. */
export function salaryNeighbours(lpa: number): SalaryPage[] {
  const i = SALARY_PAGES.findIndex((p) => p.lpa === lpa);
  return [SALARY_PAGES[i - 2], SALARY_PAGES[i - 1], SALARY_PAGES[i + 1], SALARY_PAGES[i + 2]].filter((p): p is SalaryPage => !!p);
}
