import type { CalcCurrency } from "@/domain/calculators";

/**
 * Country versions of the calculators that work the same everywhere (budget, savings goal, emergency fund). Each
 * opens in the country's currency with starting figures that fit it, and words take-home pay the way people there
 * say it. The maths is the same calculator; nothing here models a country's tax.
 */
export type Country = { slug: string; name: string; short: string; currency: CalcCurrency; symbol: string; takeHome: string; saveWhere: string };

export const COUNTRIES: Country[] = [
  { slug: "uk", name: "the UK", short: "UK", currency: "GBP", symbol: "£", takeHome: "after Income Tax and National Insurance", saveWhere: "an easy-access savings account" },
  { slug: "us", name: "the US", short: "US", currency: "USD", symbol: "$", takeHome: "after taxes and any 401(k) contribution", saveWhere: "a high-yield savings account" },
  { slug: "canada", name: "Canada", short: "Canada", currency: "CAD", symbol: "$", takeHome: "after income tax, CPP and EI", saveWhere: "a high-interest savings account" },
  { slug: "australia", name: "Australia", short: "Australia", currency: "AUD", symbol: "$", takeHome: "after tax and the Medicare levy", saveWhere: "a high-interest savings account" },
];

export const COUNTRY_TOOL_SLUGS = ["budget-calculator", "savings-goal-calculator", "emergency-fund-calculator"] as const;
export type CountryToolSlug = (typeof COUNTRY_TOOL_SLUGS)[number];
export const COUNTRY_PAGES_UPDATED = "2026-12-26";

const DEFAULTS: Record<CountryToolSlug, Record<string, Record<string, string>>> = {
  "budget-calculator": { uk: { pay: "2500" }, us: { pay: "4000" }, canada: { pay: "4000" }, australia: { pay: "5000" } },
  "savings-goal-calculator": {
    uk: { goal: "5000", saved: "500" },
    us: { goal: "6000", saved: "600" },
    canada: { goal: "6000", saved: "600" },
    australia: { goal: "8000", saved: "800" },
  },
  "emergency-fund-calculator": {
    uk: { essentials: "1600", saved: "1000", monthly: "300" },
    us: { essentials: "2800", saved: "1500", monthly: "400" },
    canada: { essentials: "2600", saved: "1500", monthly: "400" },
    australia: { essentials: "3200", saved: "2000", monthly: "500" },
  },
};

export type CountryToolPage = {
  toolSlug: CountryToolSlug;
  country: Country;
  path: string;
  title: string;
  h1: string;
  description: string;
  intro: string;
  defaults: Record<string, string>;
  faqs: { q: string; a: string }[];
};

function build(toolSlug: CountryToolSlug, c: Country): CountryToolPage {
  const path = `/tools/${toolSlug}/${c.slug}`;
  const base = { toolSlug, country: c, path, defaults: DEFAULTS[toolSlug][c.slug] };
  if (toolSlug === "budget-calculator") {
    return {
      ...base,
      title: `Free 50/30/20 Budget Calculator for ${c.short} (2026, in ${c.currency})`,
      h1: `50/30/20 budget calculator for ${c.name}`,
      description: `Split your monthly take-home pay in ${c.name} into needs, wants and savings with the 50/30/20 rule, in ${c.symbol}. Free, no sign-up.`,
      intro: `Enter your monthly take-home pay, the amount that reaches your bank ${c.takeHome}, to see how the 50/30/20 rule splits it. Change the percentages if your rent takes more than half.`,
      faqs: [
        { q: `What counts as needs in ${c.name}?`, a: "Rent or mortgage, utilities, groceries, insurance, getting to work and minimum debt payments. Anything you could cut for a month without real harm is a want." },
        { q: "Should I use gross or take-home pay?", a: `Take-home pay, ${c.takeHome}. That is the money you actually have to split.` },
        { q: "What if needs are more than 50%?", a: "That is common where rent is high. Set needs to what they really are, keep savings above zero, and take the difference from wants." },
      ],
    };
  }
  if (toolSlug === "savings-goal-calculator") {
    return {
      ...base,
      title: `Savings Goal Calculator for ${c.short}: Monthly Amount in ${c.currency} (2026)`,
      h1: `Savings goal calculator for ${c.name}`,
      description: `Work out how much to save each month in ${c.name} to reach a goal by a date, in ${c.symbol}, with or without interest. Free, no sign-up.`,
      intro: `Enter the goal, what you have saved and the months you have. Add the interest rate of your savings account to see how much it helps. Figures start in ${c.currency}.`,
      faqs: [
        { q: "Where should I keep money for a goal?", a: `For a goal a few years away or less, ${c.saveWhere} keeps it safe and easy to reach. Investing suits longer goals, since prices can fall in the short term.` },
        { q: "Does interest make a big difference?", a: "Over a year or two, not much. Over five years or more it starts to matter. Try the rate field with your account's rate." },
        { q: "How do I stay on track?", a: "Move the monthly amount on payday, before you spend. [FinTrack's savings goals](/budget-planner) show how far along you are." },
      ],
    };
  }
  return {
    ...base,
    title: `Emergency Fund Calculator for ${c.short} (2026): How Much to Save`,
    h1: `Emergency fund calculator for ${c.name}`,
    description: `How big your emergency fund should be in ${c.name}, from your essential monthly costs in ${c.symbol}, and how long it takes to build. Free, no sign-up.`,
    intro: `Enter what you must spend each month, how many months you want covered and what you can save. Three to six months is the usual range. Figures start in ${c.currency}.`,
    faqs: [
      { q: `Where should I keep an emergency fund in ${c.name}?`, a: `Somewhere you can reach within a day or two without losing value, such as ${c.saveWhere}. Keep it apart from your everyday account so it is not spent by accident.` },
      { q: "Three months or six?", a: "Three can be enough with a steady job and no dependants. Six or more suits freelancers, single earners and anyone in an unsteady industry." },
      { q: "What counts as essential?", a: "Rent or mortgage, utilities, groceries, insurance, transport to work and minimum debt payments. Leave out eating out, shopping and subscriptions." },
    ],
  };
}

export const COUNTRY_TOOL_PAGES: CountryToolPage[] = COUNTRY_TOOL_SLUGS.flatMap((t) => COUNTRIES.map((c) => build(t, c)));
export const countryToolPage = (toolSlug: string, country: string) => COUNTRY_TOOL_PAGES.find((p) => p.toolSlug === toolSlug && p.country.slug === country);
