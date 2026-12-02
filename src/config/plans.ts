/**
 * Central plan and price configuration. The UI reads prices from here and the
 * billing domain will map each price to gateway-specific IDs on the server.
 * Amounts are minor units. Launch prices are illustrative and subject to
 * market validation (spec 11.1); change them here only.
 */
/** Free days before the first charge of FinTrack One. The yearly plan is then charged automatically unless the person cancels first. */
export const TRIAL_DAYS = 5;

/**
 * `PlanId` values are stored in the database (entitlements.plan) and must not change with the brand;
 * only `name` below is shown to people. "pro" is the stored id of FinTrack One.
 */
export type PlanId = "free" | "pro";

/**
 * The authorisation Razorpay takes when someone starts a free trial in India (rupees). Razorpay Subscriptions, for a subscription
 * whose first charge is in the future: "₹5 (auto refunded)", for cards and UPI alike (razorpay.com/docs/payments/subscriptions/workflow,
 * checked 25 Nov 2026). It is not a purchase. Every sentence that mentions it uses this number, and the server
 * (AUTH_CHARGE_MAX_MINOR in src/server/payments/razorpay.ts) is derived from it, so copy and code cannot disagree.
 * PayPal takes no authorisation charge.
 */
export const AUTH_CHARGE_INR = 5;
export type Interval = "month" | "year";

/**
 * What Finn, the money assistant, may be asked on each plan, counted over a rolling window the way other assistants
 * count (20 messages in any 5 hours on Free), with a daily ceiling, a per-minute burst guard and a monthly token backstop
 * (a question is roughly 3,000 to 3,500 tokens with the person's figures attached). Quick records Finn makes in code
 * ("400 on food") never count. scansPerDay is for reading photos of bills. See docs/finn-first-plan.md, section 2.
 */
export interface AiAllowance {
  questionsPerWindow: number;
  windowHours: number;
  questionsPerDay: number;
  perMinute: number;
  scansPerDay: number;
  tokensPerMonth: number;
}
export const AI_ALLOWANCE: Record<PlanId, AiAllowance> = {
  free: { questionsPerWindow: 20, windowHours: 5, questionsPerDay: 40, perMinute: 5, scansPerDay: 3, tokensPerMonth: 600_000 },
  pro: { questionsPerWindow: 50, windowHours: 5, questionsPerDay: 150, perMinute: 10, scansPerDay: 30, tokensPerMonth: 5_000_000 },
};

/**
 * What FinTrack One unlocks, besides the bigger Finn allowance in AI_ALLOWANCE. The SERVER checks these (the forecast page, the
 * Finn answer pipeline) and every piece of marketing copy below and in the pages is derived from this list, so a feature is
 * never promised that the code does not gate, and never gated that the copy does not promise. To add a One feature: add it here,
 * gate it with `planIncludes`, and add its line to the One plan's `features`.
 */
export type OneFeature = "forecast" | "finnCharts";
export const ONE_FEATURES: Record<OneFeature, { label: string; upgradeTitle: string; upgradeBody: string }> = {
  forecast: {
    label: "Forecasting and what-if scenarios",
    upgradeTitle: "Forecasting is part of FinTrack One",
    upgradeBody: "See an estimate of your cash balance for the next 30 to 90 days, built from your bills, income and everyday spending, and try what-if changes before you make them.",
  },
  finnCharts: {
    label: "Charts in Finn's answers",
    upgradeTitle: "Charts in Finn's answers are part of FinTrack One",
    upgradeBody: "Finn still answers in words, with the figures from your records. FinTrack One adds charts to those answers.",
  },
};
/** True when the plan includes the feature. Free never does; anything unknown is treated as Free. */
export function planIncludes(plan: PlanId | null | undefined, feature: OneFeature): boolean {
  return plan === "pro" && feature in ONE_FEATURES;
}

export interface Price {
  currency: "INR" | "USD";
  interval: Interval;
  amountMinor: number;
}

export interface Plan {
  id: PlanId;
  name: string;
  summary: string;
  features: string[];
  prices: Price[];
}

export const PLANS: Plan[] = [
  {
    id: "free",
    name: "FinTrack Free",
    summary: "Everything you need to run your money day to day.",
    features: [
      "Manual transactions, accounts and wallets",
      "Monthly budgets with in-app alerts",
      "Savings goals",
      "CSV and PDF statement import with preview and duplicate checks",
      "Dashboard and analytics: spending by category, merchant and month",
      `Finn, your money assistant: ${AI_ALLOWANCE.free.questionsPerWindow} messages every ${AI_ALLOWANCE.free.windowHours} hours`,
      "Tell Finn what you spent and it is recorded, as often as you like",
      "Export and delete your data any time",
    ],
    prices: [{ currency: "INR", interval: "month", amountMinor: 0 }],
  },
  {
    id: "pro",
    name: "FinTrack One",
    summary: "More depth for people who want to look ahead.",
    features: [
      "Everything in Free",
      ONE_FEATURES.forecast.label,
      `Finn, your money assistant: ${AI_ALLOWANCE.pro.questionsPerWindow} messages every ${AI_ALLOWANCE.pro.windowHours} hours (up to ${AI_ALLOWANCE.pro.questionsPerDay} a day)`,
      ONE_FEATURES.finnCharts.label,
    ],
    prices: [
      { currency: "INR", interval: "month", amountMinor: 14900 },
      { currency: "INR", interval: "year", amountMinor: 119900 },
      // International (PayPal) prices.
      { currency: "USD", interval: "month", amountMinor: 299 },
      { currency: "USD", interval: "year", amountMinor: 2399 },
    ],
  },
];

export function priceFor(plan: Plan, interval: Interval, currency: Price["currency"] = "INR"): Price | undefined {
  return plan.prices.find((p) => p.interval === interval && p.currency === currency);
}

export const planById = (id: PlanId): Plan => PLANS.find((p) => p.id === id) ?? PLANS[0];
/** The name people see for a stored plan id. */
export const planName = (id: PlanId): string => planById(id).name;

/**
 * The price sentence for someone who has not subscribed, in the currency they will pay in: rupees first for India,
 * dollars for everyone else. Both amounts come from the plan, so it cannot disagree with checkout.
 */
export function upgradePriceLine(plan: Plan, india: boolean): string {
  const usd = { month: formatPrice(priceFor(plan, "month", "USD")!), year: formatPrice(priceFor(plan, "year", "USD")!) };
  if (!india) return `${usd.month} a month or ${usd.year} a year. Cancel any time.`;
  const inr = { month: formatPrice(priceFor(plan, "month")!), year: formatPrice(priceFor(plan, "year")!) };
  return `${inr.month} a month or ${inr.year} a year (${usd.month} or ${usd.year} outside India). Cancel any time.`;
}

/** "₹149" for a price, whole rupees when there is no fractional part. The one formatter for plan prices. */
export function formatPrice(price: Price): string {
  const major = price.amountMinor / 100;
  return new Intl.NumberFormat(price.currency === "INR" ? "en-IN" : "en-US", {
    style: "currency",
    currency: price.currency,
    maximumFractionDigits: Number.isInteger(major) ? 0 : 2,
  }).format(major);
}
