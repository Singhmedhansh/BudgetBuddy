import type { Metadata } from "next";
import { BRAND } from "@/config/brand";
import { siteOrigin } from "@/config/site-origin";

/** Locale of the product (prices are in rupees, copy is British English). */
export const LOCALE = "en_IN";

/** Every public, indexable page that has a fixed address. Help articles and legal documents are added from their own content. */
export const STATIC_PAGES = {
  home: {
    path: "/",
    title: `${BRAND.name}: Expense Tracker & Budget App with an AI Assistant`,
    description:
      "Track expenses, plan budgets and import bank statements with FinTrack. Tell Finn what you spent and ask about your own money. Free to start.",
    priority: 1,
    changeFrequency: "weekly",
  },
  expenseTracker: {
    path: "/expense-tracker",
    title: "Expense Tracker with an AI Assistant",
    description: "Record spending by typing it in plain words, import statements and see where your money went by category, merchant and month.",
    priority: 0.8,
    changeFrequency: "monthly",
  },
  budgetPlanner: {
    path: "/budget-planner",
    title: "Monthly Budget Planner",
    description: "Set monthly limits by category, get a warning before you cross them, carry unspent money forward and track savings goals.",
    priority: 0.8,
    changeFrequency: "monthly",
  },
  statementImport: {
    path: "/bank-statement-import",
    title: "Bank Statement Import (CSV and PDF)",
    description: "Bring a CSV or PDF bank statement into your expense tracker, including password-protected PDFs, and review every row first.",
    priority: 0.8,
    changeFrequency: "monthly",
  },
  pricing: {
    path: "/pricing",
    title: "Pricing",
    description: "FinTrack Free costs nothing. See what FinTrack One adds, what it costs in India and elsewhere, and how the free trial works.",
    priority: 0.8,
    changeFrequency: "monthly",
  },
  about: {
    path: "/about",
    title: "About",
    description: "What FinTrack is, who it is for, how its assistant Finn handles your numbers, and what it deliberately does not do.",
    priority: 0.5,
    changeFrequency: "monthly",
  },
  help: {
    path: "/help",
    title: "Help Centre",
    description: "Step-by-step guides for adding accounts, recording and importing transactions, setting budgets and goals, and keeping your FinTrack data safe.",
    priority: 0.7,
    changeFrequency: "monthly",
  },
  tools: {
    path: "/tools",
    title: "Free Money Calculators (2026): Budget, SIP, EMI and Salary",
    description: "Free money calculators in 12 currencies: 50/30/20 budget, student budget, loan EMI, savings goal, emergency fund, SIP and Indian in-hand salary. No sign-up.",
    priority: 0.8,
    changeFrequency: "monthly",
  },
  salary: {
    path: "/salary",
    title: "In-Hand Salary for Every CTC from 3 to 50 LPA (FY 2026-27)",
    description: "Monthly take-home pay and yearly tax for every CTC from ₹3 lakh to ₹50 lakh under the new tax regime, with the full breakdown for each.",
    priority: 0.8,
    changeFrequency: "monthly",
  },
  emi: {
    path: "/emi",
    title: "Loan EMI Table (2026): Personal, Home, Car and Education Loans",
    description: "Monthly EMIs for common personal, home, car and education loan amounts, with EMIs at other rates and tenures for each loan.",
    priority: 0.8,
    changeFrequency: "monthly",
  },
  sip: {
    path: "/sip",
    title: "SIP Return Table (2026): ₹500 to ₹50,000 a Month",
    description: "What a monthly SIP from ₹500 to ₹50,000 could grow to over 10, 15 and 20 years at assumed returns, with each figure broken down.",
    priority: 0.8,
    changeFrequency: "monthly",
  },
  alternatives: {
    path: "/alternatives",
    title: "Budget App Alternatives: Mint, YNAB, Goodbudget and More",
    description: "Alternatives to Mint, YNAB, Goodbudget, Spendee, Splitwise, Walnut and Money Manager, with prices and free plans from each app's own site.",
    priority: 0.7,
    changeFrequency: "monthly",
  },
  guides: {
    path: "/guides",
    title: "Money Guides for Students and Young Earners in India",
    description: "Plain-English guides to budgeting, tracking UPI spending, emergency funds, SIPs, your first salary and sharing costs with flatmates.",
    priority: 0.8,
    changeFrequency: "weekly",
  },
  security: {
    path: "/security",
    title: "Security and privacy",
    description: "How FinTrack protects your financial records with row-level access rules, private file storage and an audit trail, and what it deliberately does not do.",
    priority: 0.6,
    changeFrequency: "monthly",
  },
  contact: {
    path: "/contact",
    title: "Contact us",
    description: "Send the FinTrack support team a message and receive a reference number so you can follow up on your question.",
    priority: 0.5,
    changeFrequency: "yearly",
  },
} as const;

export type StaticPageKey = keyof typeof STATIC_PAGES;

const SHARE_IMAGE = { url: "/opengraph-image", width: 1200, height: 630, alt: `${BRAND.name}: ${BRAND.tagline}` };
const TWITTER_IMAGE = { url: "/twitter-image", width: 1200, height: 630, alt: SHARE_IMAGE.alt };

type PageSeo = {
  /** Page title. It is added to the site title template unless `absoluteTitle` is true. */
  title: string;
  description: string;
  /** Path starting with "/". The canonical URL is built from it. */
  path: string;
  absoluteTitle?: boolean;
  /** Keep the page out of search results (sign-in, sign-up, private app pages). */
  noindex?: boolean;
  type?: "website" | "article";
};

const fullTitle = (title: string, absolute?: boolean) => (absolute ? title : `${title} | ${BRAND.name}`);

/**
 * Metadata for one page. A page that sets its own Open Graph block replaces the layout's rather than merging
 * with it, so every field social previews need is written here, once.
 */
export function pageMetadata({ title, description, path, absoluteTitle, noindex, type = "website" }: PageSeo): Metadata {
  const shown = fullTitle(title, absoluteTitle);
  return {
    title: absoluteTitle ? { absolute: title } : title,
    description,
    alternates: { canonical: path },
    robots: noindex ? { index: false, follow: false, googleBot: { index: false, follow: false } } : { index: true, follow: true },
    openGraph: { type, url: path, siteName: BRAND.name, title: shown, description, locale: LOCALE, images: [SHARE_IMAGE] },
    twitter: { card: "summary_large_image", title: shown, description, images: [TWITTER_IMAGE] },
  };
}

/** Metadata for a page that must stay out of search results, such as sign-in or anything signed-in. */
export function privatePageMetadata(title: string, description: string = BRAND.description): Metadata {
  return {
    title,
    description,
    robots: { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false } },
  };
}

export const staticPageMetadata = (key: StaticPageKey): Metadata => {
  const p = STATIC_PAGES[key];
  return pageMetadata({ title: p.title, description: p.description, path: p.path, absoluteTitle: key === "home" });
};

/** Same form the canonical tag resolves to (the home page has no trailing slash), so the sitemap and canonicals agree. */
export const absoluteUrl = (path: string) => `${siteOrigin()}${path === "/" ? "" : path}`;
