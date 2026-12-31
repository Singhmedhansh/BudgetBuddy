// Dodo Payments: FinTrack One in rupees (UPI and Indian cards) and in dollars (cards worldwide).
//
// Dodo is a Merchant of Record: it is the legal seller, collects and remits the tax, and handles chargebacks. The contract with
// the rest of billing is the one PayPal keeps:
//   1. The server opens a checkout session for one of OUR products, created here from src/config/plans.ts (ensureDodoProduct).
//      A pending row is written with the session id (cks_…) before the person pays.
//   2. The person pays on Dodo's own page.
//   3. Access is decided only from Dodo's record of the subscription, read by the server (syncDodoSubscription). The return
//      address and a webhook only point at a subscription; neither is believed on its own.
// Prices include tax: what the pricing page says is what the person pays.

import { createHmac, timingSafeEqual } from "node:crypto";
import { planById, priceFor, type Interval, type Price } from "@/config/plans";
import { BRAND } from "@/config/brand";
import type { DodoConfig } from "./config";
import type { Admin, SubscriptionRow } from "./store";
import { BillingError, type BillingEvent, type PaymentPatch, type SubscriptionPatch } from "./types";

export type DodoCurrency = "INR" | "USD";
export const DODO_CURRENCIES: DodoCurrency[] = ["INR", "USD"];
const TIMEOUT_MS = 10_000;

/** Ids Dodo hands out. Anything else in a query string or webhook is refused before it reaches a URL or the database. */
export const DODO_SESSION_RE = /^cks_[A-Za-z0-9]{6,40}$/;
export const DODO_SUBSCRIPTION_RE = /^sub_[A-Za-z0-9]{6,40}$/;
export const DODO_PAYMENT_RE = /^pay_[A-Za-z0-9]{6,40}$/;
const DODO_PRODUCT_RE = /^pdt_[A-Za-z0-9]{6,40}$/;

async function call<T>(cfg: DodoConfig, method: "GET" | "POST" | "PATCH", path: string, body?: unknown, fetcher: typeof fetch = fetch): Promise<T> {
  let r: Response;
  try {
    r = await fetcher(`${cfg.baseUrl}${path}`, {
      method,
      headers: { Authorization: `Bearer ${cfg.apiKey}`, "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT_MS),
      cache: "no-store",
    });
  } catch {
    throw new BillingError("provider_error", 502);
  }
  if (r.status === 404) throw new BillingError("not_found", 404);
  if (!r.ok) throw new BillingError("provider_error", 502);
  return (await r.json().catch(() => ({}))) as T;
}

// ───────────── products ─────────────

/** The plan price a Dodo product sells. Only FinTrack One is sold. */
export function dodoPrice(interval: Interval, currency: DodoCurrency): Price {
  const p = priceFor(planById("pro"), interval, currency);
  if (!p) throw new BillingError("interval_unavailable");
  return p;
}

export const productRef = (interval: Interval, currency: DodoCurrency) => `one:${interval}:${currency}`;

/** The request that creates one product. Exported for tests. */
export function productBody(interval: Interval, currency: DodoCurrency, brandId?: string) {
  const price = dodoPrice(interval, currency);
  return {
    name: `${planById("pro").name} (${interval === "month" ? "monthly" : "yearly"}, ${currency})`,
    description: `${BRAND.name} paid plan, billed ${interval === "month" ? "every month" : "every year"}. Cancel any time.`,
    tax_category: "saas",
    ...(brandId ? { brand_id: brandId } : {}),
    price: {
      type: "recurring_price",
      currency,
      price: price.amountMinor,
      discount: 0,
      purchasing_power_parity: false,
      tax_inclusive: true,
      payment_frequency_count: 1,
      payment_frequency_interval: interval === "month" ? "Month" : "Year",
      // How long the subscription may run, not how often it charges: Dodo's own advice is the 20-year maximum.
      subscription_period_count: 20,
      subscription_period_interval: "Year",
      trial_period_days: 0,
    },
    metadata: { fintrack_ref: productRef(interval, currency) },
  };
}

/**
 * The Dodo product for a plan price, created the first time it is needed and kept in billing_provider_products. Keyed by the
 * price too, so a price changed in plans.ts gets a new product rather than being sold at the old one. Two first checkouts at
 * once may create two products; the first one stored wins and the other is never used.
 */
export async function ensureDodoProduct(cfg: DodoConfig, admin: Admin, interval: Interval, currency: DodoCurrency, fetcher: typeof fetch = fetch): Promise<string> {
  const ref = productRef(interval, currency);
  const amount = dodoPrice(interval, currency).amountMinor;
  const find = async () => {
    const { data } = await admin.from("billing_provider_products").select("product_id").eq("provider", "dodo").eq("mode", cfg.mode).eq("ref", ref).eq("amount_minor", amount).maybeSingle();
    return (data as { product_id: string } | null)?.product_id ?? null;
  };
  const known = await find();
  if (known) return known;
  const created = await call<{ product_id?: string }>(cfg, "POST", "/products", productBody(interval, currency, cfg.brandId), fetcher);
  if (!created.product_id || !DODO_PRODUCT_RE.test(created.product_id)) throw new BillingError("provider_error", 502);
  await admin.from("billing_provider_products").upsert({ provider: "dodo", mode: cfg.mode, ref, product_id: created.product_id, amount_minor: amount, currency }, { onConflict: "provider,mode,ref,amount_minor", ignoreDuplicates: true });
  return (await find()) ?? created.product_id;
}

/** Every product id FinTrack has made for a plan period and currency, in this mode (older prices included, for existing subscribers). */
async function knownProducts(cfg: DodoConfig, admin: Admin, interval: Interval, currency: string): Promise<string[]> {
  const { data } = await admin.from("billing_provider_products").select("product_id").eq("provider", "dodo").eq("mode", cfg.mode).eq("ref", `one:${interval}:${currency}`);
  return ((data ?? []) as { product_id: string }[]).map((r) => r.product_id);
}

// ───────────── checkout ─────────────

export interface DodoCheckout {
  sessionId: string;
  checkoutUrl: string;
  amountMinor: number;
  currency: DodoCurrency;
}

/** The request that opens a checkout session. Exported for tests. */
export function checkoutBody(args: { productId: string; currency: DodoCurrency; userId: string; email: string | null; trialDays: number; returnUrl: string; cancelUrl: string }) {
  return {
    product_cart: [{ product_id: args.productId, quantity: 1 }],
    ...(args.email && args.email.includes("@") ? { customer: { email: args.email } } : {}),
    // UPI is shown only to someone billed in India.
    ...(args.currency === "INR" ? { billing_address: { country: "IN" } } : {}),
    return_url: args.returnUrl,
    cancel_url: args.cancelUrl,
    metadata: { fintrack_user: args.userId },
    subscription_data: { trial_period_days: Math.max(0, Math.floor(args.trialDays)) },
    // One price, one currency: neither can be changed on Dodo's page. FinTrack's own codes are not Dodo codes.
    feature_flags: { allow_currency_selection: false, allow_discount_code: false, allow_phone_number_collection: false },
    customization: { theme: "light" },
  };
}

export async function createDodoCheckout(
  cfg: DodoConfig,
  admin: Admin,
  args: { interval: Interval; currency: DodoCurrency; userId: string; email: string | null; trialDays: number; returnUrl: string; cancelUrl: string },
  fetcher: typeof fetch = fetch,
): Promise<DodoCheckout> {
  const productId = await ensureDodoProduct(cfg, admin, args.interval, args.currency, fetcher);
  const r = await call<{ session_id?: string; checkout_url?: string }>(cfg, "POST", "/checkouts", checkoutBody({ ...args, productId }), fetcher);
  const sessionId = String(r.session_id ?? "");
  const checkoutUrl = String(r.checkout_url ?? "");
  // Only Dodo's own checkout page is ever sent to the browser.
  if (!DODO_SESSION_RE.test(sessionId) || !/^https:\/\/([a-z0-9-]+\.)*dodopayments\.com\//.test(checkoutUrl)) throw new BillingError("provider_error", 502);
  return { sessionId, checkoutUrl, amountMinor: dodoPrice(args.interval, args.currency).amountMinor, currency: args.currency };
}

// ───────────── reading Dodo ─────────────

export interface DodoSubscription {
  subscription_id: string;
  status: "pending" | "active" | "on_hold" | "paused" | "cancelled" | "failed" | "expired" | "past_due" | string;
  product_id: string;
  currency: string;
  created_at: string;
  next_billing_date?: string | null;
  previous_billing_date?: string | null;
  cancel_at_next_billing_date?: boolean;
  cancelled_at?: string | null;
  expires_at?: string | null;
  trial_period_days?: number;
  metadata?: Record<string, unknown> | null;
  customer?: { customer_id?: string; email?: string } | null;
}

export interface DodoPayment {
  payment_id: string;
  status?: string | null;
  total_amount?: number;
  currency?: string;
  subscription_id?: string | null;
  checkout_session_id?: string | null;
  created_at?: string;
  refund_status?: string | null;
}

export const getDodoSubscription = (cfg: DodoConfig, id: string, fetcher: typeof fetch = fetch) => {
  if (!DODO_SUBSCRIPTION_RE.test(id)) throw new BillingError("invalid_request");
  return call<DodoSubscription>(cfg, "GET", `/subscriptions/${id}`, undefined, fetcher);
};
export const getDodoPayment = (cfg: DodoConfig, id: string, fetcher: typeof fetch = fetch) => {
  if (!DODO_PAYMENT_RE.test(id)) throw new BillingError("invalid_request");
  return call<DodoPayment>(cfg, "GET", `/payments/${id}`, undefined, fetcher);
};
const getDodoSession = (cfg: DodoConfig, id: string, fetcher: typeof fetch = fetch) => call<{ payment_id?: string | null; payment_status?: string | null }>(cfg, "GET", `/checkouts/${id}`, undefined, fetcher);

const iso = (v: string | null | undefined) => (v && Number.isFinite(Date.parse(v)) ? new Date(v).toISOString() : null);

/** Dodo's subscription as FinTrack's subscription fields. Exported for tests. */
export function dodoSubscriptionPatch(sub: DodoSubscription): SubscriptionPatch {
  const status: SubscriptionPatch["status"] =
    sub.status === "active" ? "active"
      : sub.status === "on_hold" || sub.status === "past_due" || sub.status === "paused" ? "past_due"
        : sub.status === "cancelled" ? "canceled"
          : sub.status === "pending" ? "pending"
            : "expired"; // failed, expired, anything new
  const started = status === "active" || status === "past_due" || status === "canceled";
  return {
    provider_subscription_id: sub.subscription_id,
    provider_customer_id: sub.customer?.customer_id ?? null,
    status,
    current_period_start: iso(sub.previous_billing_date) ?? iso(sub.created_at),
    // Cancelled: access runs to the end of what was paid for, which is the date the next charge would have been.
    current_period_end: status === "expired" ? (iso(sub.expires_at) ?? new Date().toISOString()) : iso(sub.next_billing_date),
    cancel_at_period_end: status === "canceled" || sub.cancel_at_next_billing_date === true,
    started_at: started ? iso(sub.created_at) : null,
    canceled_at: iso(sub.cancelled_at),
  };
}

/** A payment as FinTrack's payment ledger row. Exported for tests. */
export function dodoPaymentPatch(p: DodoPayment): PaymentPatch | null {
  if (!p.payment_id) return null;
  const status: PaymentPatch["status"] =
    p.refund_status === "full" ? "refunded"
      : p.refund_status === "partial" ? "partially_refunded"
        : p.status === "succeeded" ? "captured"
          : p.status === "failed" || p.status === "cancelled" ? "failed"
            : "created";
  return {
    provider_payment_id: p.payment_id,
    provider_order_id: p.checkout_session_id ?? null,
    provider_subscription_id: p.subscription_id ?? null,
    ...(typeof p.total_amount === "number" ? { amount_minor: p.total_amount } : {}),
    ...(p.currency ? { currency: p.currency } : {}),
    status,
    paid_at: status === "captured" ? iso(p.created_at) : null,
  };
}

/**
 * The subscription as Dodo reports it now, checked against the row on record: same person, a product FinTrack made for this
 * period and currency. Returns the event to apply.
 */
export async function syncDodoSubscription(
  cfg: DodoConfig,
  admin: Admin,
  row: Pick<SubscriptionRow, "provider_subscription_id" | "user_id" | "interval" | "currency">,
  ids: { eventId: string; eventType: string },
  extra: { payment?: PaymentPatch | null } = {},
  fetcher: typeof fetch = fetch,
): Promise<BillingEvent> {
  if (!row.user_id) throw new BillingError("owner_mismatch", 403);
  const sub = await getDodoSubscription(cfg, row.provider_subscription_id, fetcher);
  const products = await knownProducts(cfg, admin, row.interval, row.currency);
  // The product pins the plan, period, price and currency. Dodo reports a subscription's currency as the account's settlement
  // currency (US dollars here) even when the customer pays in rupees, so the subscription's own currency is not compared.
  if (!products.includes(sub.product_id)) throw new BillingError("plan_mismatch");
  const owner = sub.metadata?.fintrack_user;
  if (typeof owner === "string" && owner && owner !== row.user_id) throw new BillingError("owner_mismatch", 403);
  return { provider: "dodo", eventId: ids.eventId, eventType: ids.eventType, eventAt: new Date(), userId: row.user_id, subscription: dodoSubscriptionPatch(sub), payment: extra.payment ?? null };
}

/**
 * Ties a new Dodo subscription to the checkout the signed-in person started. The pending row holds the checkout session id until
 * Dodo has a subscription id. Proof that the subscription came from that checkout, any one of: the session's payment names it, or
 * Dodo carried our note of the person onto it, or it is for this person's email and was created after the checkout began. The
 * product and currency are checked by syncDodoSubscription. Returns the row, now keyed by the subscription id, or null.
 */
export async function linkDodoSubscription(
  cfg: DodoConfig,
  admin: Admin,
  args: { userId: string; email: string | null; subscriptionId: string },
  fetcher: typeof fetch = fetch,
): Promise<SubscriptionRow | null> {
  if (!DODO_SUBSCRIPTION_RE.test(args.subscriptionId)) return null;
  const { data: already } = await admin.from("billing_subscriptions").select("*").eq("provider", "dodo").eq("provider_subscription_id", args.subscriptionId).maybeSingle();
  if (already) return (already as SubscriptionRow).user_id === args.userId ? (already as SubscriptionRow) : null;

  const { data: open } = await admin.from("billing_subscriptions").select("*").eq("provider", "dodo").eq("user_id", args.userId).like("provider_subscription_id", "cks_%").gte("created_at", new Date(Date.now() - 48 * 3_600_000).toISOString()).order("created_at", { ascending: false }).limit(5);
  const rows = (open ?? []) as SubscriptionRow[];
  if (rows.length === 0) return null;
  const sub = await getDodoSubscription(cfg, args.subscriptionId, fetcher);

  for (const row of rows) {
    let proven = sub.metadata?.fintrack_user === args.userId;
    if (!proven) {
      const session = await getDodoSession(cfg, row.provider_subscription_id, fetcher).catch(() => null);
      if (session?.payment_id && DODO_PAYMENT_RE.test(session.payment_id)) {
        const pay = await getDodoPayment(cfg, session.payment_id, fetcher).catch(() => null);
        proven = !!pay && (pay.subscription_id === args.subscriptionId || ((pay as { subscription_ids?: string[] }).subscription_ids ?? []).includes(args.subscriptionId));
      }
    }
    if (!proven && args.email && sub.customer?.email) {
      proven = sub.customer.email.trim().toLowerCase() === args.email.trim().toLowerCase() && Date.parse(sub.created_at) >= Date.parse(row.created_at) - 60_000;
    }
    if (!proven) continue;
    // Tie it only to the checkout for the same product: one person can have opened more than one checkout.
    if (!(await knownProducts(cfg, admin, row.interval, row.currency)).includes(sub.product_id)) continue;
    const { data: moved } = await admin.from("billing_subscriptions").update({ provider_subscription_id: args.subscriptionId }).eq("id", row.id).eq("provider_subscription_id", row.provider_subscription_id).select("*").maybeSingle();
    return (moved as SubscriptionRow | null) ?? null;
  }
  return null;
}

/** Stops renewal at the end of the paid period. What was paid for runs to its end; nothing is refunded here. */
export async function cancelDodoSubscription(cfg: DodoConfig, id: string, fetcher: typeof fetch = fetch): Promise<void> {
  if (!DODO_SUBSCRIPTION_RE.test(id)) return; // a checkout that never became a subscription: nothing to stop
  await call(cfg, "PATCH", `/subscriptions/${id}`, { cancel_at_next_billing_date: true }, fetcher);
}

// ───────────── webhook ─────────────

/**
 * Standard Webhooks, which Dodo uses: the signature is HMAC-SHA256 over "id.timestamp.body" with the secret after "whsec_",
 * base64-decoded. The header may hold several "v1,<sig>" entries. Deliveries older or newer than five minutes are refused.
 */
export function verifyDodoWebhook(secret: string | undefined, raw: string, headers: Headers, now: Date = new Date()): boolean {
  if (!secret) return false;
  const id = headers.get("webhook-id");
  const ts = headers.get("webhook-timestamp");
  const sig = headers.get("webhook-signature");
  if (!id || !ts || !sig || !/^\d{1,12}$/.test(ts)) return false;
  if (Math.abs(now.getTime() / 1000 - Number(ts)) > 300) return false;
  let key: Buffer;
  try {
    key = Buffer.from(secret.startsWith("whsec_") ? secret.slice(6) : secret, "base64");
  } catch {
    return false;
  }
  if (key.length === 0) return false;
  const expected = Buffer.from(createHmac("sha256", key).update(`${id}.${ts}.${raw}`).digest("base64"));
  return sig.split(" ").some((part) => {
    const [version, value] = part.split(",");
    if (version !== "v1" || !value) return false;
    const got = Buffer.from(value);
    return got.length === expected.length && timingSafeEqual(got, expected);
  });
}

/** The Dodo webhook events to switch on for /api/webhooks/dodo. Anything else that arrives is stored once and ignored. */
export const DODO_REQUIRED_EVENTS = [
  "subscription.active",
  "subscription.renewed",
  "subscription.updated",
  "subscription.on_hold",
  "subscription.past_due",
  "subscription.cancelled",
  "subscription.reactivated",
  "subscription.failed",
  "subscription.expired",
  "payment.succeeded",
  "payment.failed",
  "refund.succeeded",
] as const;

/** What a webhook names: a subscription, a payment, or nothing FinTrack acts on. Only used to find what to re-read. */
export function dodoEventTarget(event: unknown): { subscriptionId: string | null; paymentId: string | null; userNote: string | null } {
  const e = event as { type?: string; data?: { subscription_id?: unknown; payment_id?: unknown; metadata?: { fintrack_user?: unknown } } };
  const type = String(e?.type ?? "");
  const s = typeof e?.data?.subscription_id === "string" && DODO_SUBSCRIPTION_RE.test(e.data.subscription_id) ? e.data.subscription_id : null;
  const p = typeof e?.data?.payment_id === "string" && DODO_PAYMENT_RE.test(e.data.payment_id) ? e.data.payment_id : null;
  const note = typeof e?.data?.metadata?.fintrack_user === "string" ? e.data.metadata.fintrack_user : null;
  if (type.startsWith("subscription.")) return { subscriptionId: s, paymentId: type === "subscription.renewed" ? p : null, userNote: note };
  if (type.startsWith("payment.") || type.startsWith("refund.")) return { subscriptionId: s, paymentId: p, userNote: note };
  return { subscriptionId: null, paymentId: null, userNote: null };
}

// ───────────── health ─────────────

/** For /api/health/payments: whether the key works and the webhook secret is set. Never a key, id or amount. */
export async function dodoHealth(cfg: DodoConfig | null, fetcher: typeof fetch = fetch): Promise<{ mode: string; key: string; webhookSecret: boolean } | null> {
  if (!cfg) return null;
  try {
    await call(cfg, "GET", "/products?page_size=1", undefined, fetcher);
    return { mode: cfg.mode, key: "ok", webhookSecret: !!cfg.webhookKey };
  } catch {
    return { mode: cfg.mode, key: "rejected", webhookSecret: !!cfg.webhookKey };
  }
}

export const isDodoCurrency = (v: unknown): v is DodoCurrency => v === "INR" || v === "USD";
