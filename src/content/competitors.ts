import { TRIAL_DAYS } from "@/config/plans";

/**
 * Other money apps, for the alternatives and comparison pages. Every fact here was read on the app's own site or
 * store listing (or, for Mint's closure, its Wikipedia article), and each app carries that source. Prices are as
 * those pages showed them in December 2026. Leave a field out rather than guess: the page then says the site does
 * not state it. Re-check these before changing a page, since prices move.
 */
export type Competitor = {
  slug: string;
  name: string;
  /** One line on what it is, in our words, from its own page. */
  what: string;
  price: string;
  free: string;
  bank: string;
  entry: string;
  platforms: string;
  /** Where it is honestly the better pick. */
  betterFor: string;
  /** What is different about FinTrack for someone coming from this app. */
  fintrackDiff: string;
  closed?: string;
  source: { label: string; url: string };
};

export const COMPETITORS_CHECKED = "December 2026";
export const COMPETITOR_PAGES_UPDATED = "2026-12-26";

export const COMPETITORS: Competitor[] = [
  {
    slug: "mint",
    name: "Mint",
    what: "Intuit's free budgeting app, which linked bank accounts and tracked spending automatically.",
    price: "Was free",
    free: "Closed",
    bank: "Linked bank accounts while it ran",
    entry: "Automatic, from linked accounts",
    platforms: "Closed",
    betterFor: "Nothing now: Mint has closed.",
    fintrackDiff: "FinTrack does not link to your bank. You import statements or tell Finn what you spent, which works with any bank in any of 38 currencies.",
    closed: "Intuit closed Mint on 23 March 2024 and pointed its users to Credit Karma.",
    source: { label: "Intuit Mint on Wikipedia", url: "https://en.wikipedia.org/wiki/Intuit_Mint" },
  },
  {
    slug: "ynab",
    name: "YNAB",
    what: "You Need a Budget, a zero-based budgeting app where every unit of money gets a job.",
    price: "$14.99 a month or $109 a year (US dollars)",
    free: "34-day free trial; college students can get a free year",
    bank: "Direct import from selected US, Canadian, UK and EU banks; file import elsewhere",
    entry: "Bank import, file import or by hand",
    platforms: "Web and phone apps",
    betterFor: "People in the US, Canada, the UK or the EU who want a strict zero-based method and automatic bank import.",
    fintrackDiff: "FinTrack has a free plan with no time limit, and FinTrack One costs $2.99 a month (₹149 in India). It does not import from banks directly; you import a statement or tell Finn what you spent.",
    source: { label: "YNAB pricing page", url: "https://ynab.com/pricing" },
  },
  {
    slug: "goodbudget",
    name: "Goodbudget",
    what: "An envelope budgeting app for households, synced across phones and the web.",
    price: "Premium is $10 a month or $80 a year (US dollars)",
    free: "Free plan with 10 regular and 10 annual envelopes, 1 account, 2 devices and 1 year of history",
    bank: "Automatic bank sync on Premium, for US banks only",
    entry: "By hand, or bank sync for US banks on Premium",
    platforms: "Web, Android and iPhone",
    betterFor: "Couples and families who like envelope budgeting and want it on two or more phones.",
    fintrackDiff: "FinTrack's free plan has no limit on accounts or budget categories, imports CSV and PDF statements from any bank, and lets you record spending by typing a sentence to Finn.",
    source: { label: "Goodbudget plans page", url: "https://goodbudget.com/?p=12285" },
  },
  {
    slug: "spendee",
    name: "Spendee",
    what: "An expense tracker with wallets, budgets and shared wallets.",
    price: "Plus $2.49 a month or $27.99 a year; Premium $6.99 a month or $35.99 a year (US prices; they vary by country)",
    free: "Free plan with manual entries, one cash wallet and one total budget",
    bank: "Bank connection on Premium only",
    entry: "By hand, or bank connection on Premium",
    platforms: "iPhone and Android apps, with a web app",
    betterFor: "People who want bank connection and shared wallets on their phone, in a country Spendee's bank list covers.",
    fintrackDiff: "FinTrack's free plan includes budgets for every category, savings goals and CSV and PDF statement import, and Finn records spending from a plain sentence.",
    source: { label: "Spendee plans and pricing", url: "https://www.spendee.com/premium" },
  },
  {
    slug: "splitwise",
    name: "Splitwise",
    what: "An app for sharing expenses with friends, flatmates and family and tracking who owes whom.",
    price: "Free, with Splitwise Pro as a monthly or yearly subscription; the price varies by country",
    free: "Free to record shared expenses and balances",
    bank: "Not a bank-linked budget app",
    entry: "By hand, per shared expense",
    platforms: "Phone apps, with balances online",
    betterFor: "Splitting bills in a group and settling who owes whom. FinTrack does not do that.",
    fintrackDiff: "FinTrack is for your own budget: what you spend, by category and month, with limits and savings goals. Many people use Splitwise for the group and FinTrack for their own money.",
    source: { label: "Splitwise on the App Store", url: "https://apps.apple.com/us/app/splitwise/id458023433" },
  },
  {
    slug: "walnut",
    name: "Walnut (now axio)",
    what: "An Indian expense tracker, now called axio, that reads bank, UPI, card and wallet SMS to log spending automatically.",
    price: "Its site does not state a price for expense tracking",
    free: "Not stated on its site",
    bank: "Reads transaction SMS on your phone",
    entry: "Automatic, from SMS",
    platforms: "Phone app",
    betterFor: "Android users in India who want spending logged from SMS with no typing.",
    fintrackDiff: "FinTrack never reads your messages. You import a bank statement or tell Finn what you spent, and it works on any device with a browser and in 38 currencies.",
    source: { label: "axio's guide to managing money", url: "https://www.axio.co.in/blogs/managing-money-with-axio" },
  },
  {
    slug: "money-manager",
    name: "Money Manager (Realbyte)",
    what: "A phone app for recording expenses and income, with budgets and a calendar view.",
    price: "Free app; its sync service is $2.49 a month or $19.99 a year (US prices)",
    free: "Free to download and use",
    bank: "Its listing does not mention bank sync",
    entry: "By hand",
    platforms: "iPhone and iPad, with a view from a PC over Wi-Fi",
    betterFor: "People who want a simple phone ledger and are happy to type every entry.",
    fintrackDiff: "FinTrack imports CSV and PDF bank statements, records a sentence like \"400 on lunch\" through Finn, and emails you before bills are due.",
    source: { label: "Money Manager on the App Store", url: "https://apps.apple.com/app/id560481810" },
  },
];

/** FinTrack's own side of every comparison, from src/config/plans.ts and the product as it is today. */
export const FINTRACK_FACTS = {
  price: `Free plan with no time limit; FinTrack One is ₹149 a month or ₹1,199 a year in India, $2.99 or $23.99 elsewhere, with a ${TRIAL_DAYS}-day free trial`,
  free: "Accounts, budgets, savings goals, statement import, analytics and Finn, with no time limit",
  bank: "Does not connect to your bank; imports CSV and PDF statements, including locked PDFs",
  entry: "Tell Finn what you spent in plain words, add it yourself or import a statement",
  platforms: "Any phone or computer with a web browser",
};

export const competitorBySlug = (slug: string) => COMPETITORS.find((c) => c.slug === slug);

export const alternativesSlug = (c: Competitor) => `${c.slug}-alternatives`;
export const versusSlug = (c: Competitor) => `fintrack-vs-${c.slug}`;

/** The other apps listed on an alternatives page: open ones only, never the app itself. */
export const alternativesTo = (c: Competitor) => COMPETITORS.filter((x) => x.slug !== c.slug && !x.closed);

/** "Money Manager" for "Money Manager (Realbyte)", for titles. */
export const shortName = (c: Competitor) => c.name.replace(/ \(.*\)$/, "");

export function alternativesSeo(c: Competitor) {
  const n = alternativesTo(c).length + 1;
  return {
    title: `${n} Best ${shortName(c)} Alternatives in 2026 (Free and Paid)`,
    description: c.closed
      ? `${c.closed.replace(" and pointed its users to Credit Karma", "")} Here are ${n} budgeting apps to move to, with prices and free plans from each app's own site.`
      : `${n} alternatives to ${c.name}, with what each costs, what the free plan covers and who each suits, from each app's own site.`,
  };
}

export function versusSeo(c: Competitor) {
  return {
    title: `FinTrack vs ${shortName(c)} (2026): Price, Features and Who Each Suits`,
    description: `FinTrack and ${shortName(c)} side by side: price, free plan, bank connection and how you record spending, and when ${shortName(c)} is the better pick.`,
  };
}

export const VERSUS = COMPETITORS.filter((c) => !c.closed);
