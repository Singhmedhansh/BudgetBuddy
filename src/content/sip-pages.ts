import { formatInr, sip, type SipResult } from "@/domain/calculators";
import { inrWords } from "./money-words";

/**
 * One page per SIP people search for ("5000 SIP for 10 years"). Figures use the SIP calculator's own formula at
 * steady assumed returns, which the page names as assumptions. Real returns vary and can be negative.
 */
export const SIP_AMOUNTS = [500, 1_000, 2_000, 3_000, 5_000, 10_000, 15_000, 20_000, 25_000, 50_000] as const;
export const SIP_YEARS = [10, 15, 20] as const;
/** Return used in the title. */
export const SIP_HEADLINE_RATE = 12;
/** Returns shown side by side on each page. */
export const SIP_RATES = [8, 10, 12, 15] as const;
export const SIP_PAGES_UPDATED = "2026-12-26";

export type SipPage = {
  slug: string;
  monthly: number;
  years: number;
  result: SipResult;
  title: string;
  h1: string;
  description: string;
  byRate: { rate: number; result: SipResult }[];
  byYears: { years: number; result: SipResult }[];
  faqs: { q: string; a: string }[];
};

export const sipSlug = (monthly: number, years: number) => `${monthly}-sip-for-${years}-years`;

function build(monthly: number, years: number): SipPage {
  const result = sip(monthly, SIP_HEADLINE_RATE, years);
  const m = formatInr(monthly);
  const fv = inrWords(result.futureValue);
  const at10 = sip(monthly, 10, years);
  return {
    slug: sipSlug(monthly, years),
    monthly,
    years,
    result,
    title: `${m} SIP for ${years} Years: About ${fv} at 12% (2026)`,
    h1: `${m} a month SIP for ${years} years`,
    description: `${m} a month for ${years} years is ${inrWords(result.invested)} invested. At an assumed 12% a year it could grow to about ${fv}. See 8%, 10% and 15% too.`,
    byRate: SIP_RATES.map((rate) => ({ rate, result: sip(monthly, rate, years) })),
    byYears: [5, 10, 15, 20, 25, 30].map((y) => ({ years: y, result: sip(monthly, SIP_HEADLINE_RATE, y) })),
    faqs: [
      {
        q: `What will ${m} a month in SIP become in ${years} years?`,
        a: `About ${formatInr(result.futureValue)} if the fund returns a steady 12% a year, or ${formatInr(at10.futureValue)} at 10%. You would have put in ${formatInr(result.invested)} yourself. Real returns go up and down from year to year, and can be lower or negative.`,
      },
      {
        q: "Is 12% a realistic return?",
        a: "Nobody can promise a return. Equity funds have had long stretches above and below 12%, and debt funds usually return less. The table shows several rates so you can plan around a cautious one.",
      },
      {
        q: "How is this worked out?",
        a: "Each month's instalment is assumed to be invested at the start of the month and to grow at a steady monthly rate. That is the same formula most SIP calculators use. It leaves out fund expenses, exit loads and tax on gains.",
      },
      {
        q: "Where do I start a SIP?",
        a: "Through a mutual fund's own site, a registered distributor or an investment app. Before you start, it helps to have an [emergency fund](/tools/emergency-fund-calculator) in place, so you never have to stop the SIP to cover a surprise cost.",
      },
    ],
  };
}

export const SIP_PAGES: SipPage[] = SIP_AMOUNTS.flatMap((a) => SIP_YEARS.map((y) => build(a, y)));
export const sipPageBySlug = (slug: string) => SIP_PAGES.find((p) => p.slug === slug);

export function sipNeighbours(page: SipPage): SipPage[] {
  const sameAmount = SIP_PAGES.filter((p) => p.monthly === page.monthly && p.years !== page.years);
  const i = SIP_AMOUNTS.indexOf(page.monthly as (typeof SIP_AMOUNTS)[number]);
  const nearAmounts = [SIP_AMOUNTS[i - 1], SIP_AMOUNTS[i + 1]].filter((a): a is (typeof SIP_AMOUNTS)[number] => a !== undefined);
  const sameYears = nearAmounts.map((a) => SIP_PAGES.find((p) => p.monthly === a && p.years === page.years)!);
  return [...sameAmount, ...sameYears];
}
