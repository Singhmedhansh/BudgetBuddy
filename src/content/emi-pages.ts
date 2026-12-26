import { emi, formatInr, type EmiResult } from "@/domain/calculators";
import { amountLabel, amountSlug, inrWords } from "./money-words";

/**
 * One page per loan that people search for ("EMI for 10 lakh personal loan"). Every figure comes from the same
 * reducing-balance formula as the EMI calculator. Rates are examples the page names as examples, never a bank's offer.
 */
export type LoanKind = "personal" | "home" | "car" | "education";

type LoanSpec = {
  kind: LoanKind;
  name: string;
  amounts: number[];
  /** Example rate used in the title, as a percentage a year. */
  rate: number;
  /** Example tenure used in the title, in years. */
  years: number;
  /** Rates and tenures shown in the comparison table. */
  rates: number[];
  tenures: number[];
  note: string;
};

const L = 1_00_000;

export const LOANS: LoanSpec[] = [
  {
    kind: "personal",
    name: "personal loan",
    amounts: [1, 2, 3, 5, 7, 10, 15, 20].map((x) => x * L),
    rate: 12,
    years: 5,
    rates: [10.5, 12, 14, 16],
    tenures: [1, 2, 3, 4, 5],
    note: "Personal loans are unsecured, so the rate depends heavily on your credit score and income. Most also charge a processing fee, which is not in these figures.",
  },
  {
    kind: "home",
    name: "home loan",
    amounts: [20, 25, 30, 40, 50, 60, 75, 100].map((x) => x * L),
    rate: 8.5,
    years: 20,
    rates: [8, 8.5, 9, 9.5, 10],
    tenures: [10, 15, 20, 25, 30],
    note: "Most home loans in India have a floating rate, so the EMI or the tenure changes when the rate moves. The bank usually lends up to 75% to 90% of the property's value, so the down payment and stamp duty are on top.",
  },
  {
    kind: "car",
    name: "car loan",
    amounts: [3, 5, 7, 8, 10, 12, 15].map((x) => x * L),
    rate: 9,
    years: 5,
    rates: [8.5, 9, 10, 11],
    tenures: [3, 4, 5, 7],
    note: "Car loans are secured against the car. Insurance, registration and the down payment are separate from the loan, and some lenders charge for paying it off early.",
  },
  {
    kind: "education",
    name: "education loan",
    amounts: [5, 10, 15, 20, 30].map((x) => x * L),
    rate: 10,
    years: 7,
    rates: [9, 10, 11, 12],
    tenures: [5, 7, 10, 15],
    note: "Many education loans let you start repaying after the course ends. Interest usually keeps building during that time, so the EMI is higher than these figures if the unpaid interest is added to the loan.",
  },
];

export const EMI_PAGES_UPDATED = "2026-12-26";

export type EmiPage = {
  slug: string;
  kind: LoanKind;
  loanName: string;
  amount: number;
  rate: number;
  years: number;
  result: EmiResult;
  title: string;
  h1: string;
  description: string;
  rates: number[];
  tenures: number[];
  /** EMI for each rate (rows) and tenure (columns). */
  grid: number[][];
  note: string;
  faqs: { q: string; a: string }[];
};

export const emiSlug = (kind: LoanKind, amount: number) => `${amountSlug(amount)}-${kind}-loan-emi`;

function build(spec: LoanSpec, amount: number): EmiPage {
  const result = emi(amount, spec.rate, spec.years * 12);
  const words = inrWords(amount);
  const shorter = spec.tenures.filter((t) => t < spec.years).at(-1);
  const shorterEmi = shorter ? emi(amount, spec.rate, shorter * 12) : null;
  const faqs = [
    {
      q: `What is the EMI on a ${words} ${spec.name}?`,
      a: `About ${formatInr(result.emi)} a month at ${spec.rate}% a year over ${spec.years} years. Over the whole loan you would repay ${formatInr(result.totalPaid)}, of which ${formatInr(result.totalInterest)} is interest. The rate here is an example; your lender's rate decides the real figure.`,
    },
    {
      q: `How much interest do I pay on a ${words} ${spec.name}?`,
      a: `${formatInr(result.totalInterest)} at ${spec.rate}% over ${spec.years} years.${shorterEmi && shorter ? ` Over ${shorter} years it falls to ${formatInr(shorterEmi.totalInterest)}, with a higher EMI of ${formatInr(shorterEmi.emi)}.` : ""}`,
    },
    {
      q: "How is the EMI worked out?",
      a: "With the reducing-balance formula banks use: P × r × (1 + r)^n ÷ ((1 + r)^n − 1), where P is the loan, r the monthly rate and n the number of months. Each EMI pays the month's interest first and the rest reduces the loan.",
    },
    {
      q: "How much EMI can I afford?",
      a: "A common rule of thumb is to keep all your EMIs together under about 40% of your monthly take-home pay. The [budget calculator](/tools/budget-calculator?c=INR) shows what is left for everything else.",
    },
  ];
  return {
    slug: emiSlug(spec.kind, amount),
    kind: spec.kind,
    loanName: spec.name,
    amount,
    rate: spec.rate,
    years: spec.years,
    result,
    title: `EMI on ${words} ${titleCase(spec.name)}: ${formatInr(result.emi)} a Month (2026)`,
    h1: `EMI on a ${words} ${spec.name}`,
    description: `A ${words} ${spec.name} at ${spec.rate}% for ${spec.years} years costs about ${formatInr(result.emi)} a month and ${formatInr(result.totalInterest)} in interest. EMIs at other rates and tenures.`,
    rates: spec.rates,
    tenures: spec.tenures,
    grid: spec.rates.map((r) => spec.tenures.map((t) => emi(amount, r, t * 12).emi)),
    note: spec.note,
    faqs,
  };
}

const titleCase = (s: string) => s.replace(/\b\w/g, (c) => c.toUpperCase());

export const EMI_PAGES: EmiPage[] = LOANS.flatMap((spec) => spec.amounts.map((a) => build(spec, a)));

export const emiPageBySlug = (slug: string) => EMI_PAGES.find((p) => p.slug === slug);

/** Other amounts of the same kind of loan, then the same amount as other kinds where one exists. */
export function emiNeighbours(page: EmiPage): EmiPage[] {
  const same = EMI_PAGES.filter((p) => p.kind === page.kind && p.slug !== page.slug);
  const i = EMI_PAGES.filter((p) => p.kind === page.kind).findIndex((p) => p.slug === page.slug);
  const near = same.slice(Math.max(0, i - 2), Math.max(0, i - 2) + 4);
  const other = EMI_PAGES.filter((p) => p.kind !== page.kind && p.amount === page.amount);
  return [...near, ...other];
}

export { amountLabel };
