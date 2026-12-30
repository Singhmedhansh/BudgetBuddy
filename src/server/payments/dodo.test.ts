import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { checkoutProviders, dodoConfig } from "./config";
import { checkoutBody, dodoEventTarget, dodoPaymentPatch, dodoSubscriptionPatch, productBody, verifyDodoWebhook, DODO_REQUIRED_EVENTS } from "./dodo";

const SECRET_BYTES = Buffer.from("fintrack-dodo-test-secret-32bytes!!");
const SECRET = `whsec_${SECRET_BYTES.toString("base64")}`;
const sign = (id: string, ts: string, body: string) => `v1,${createHmac("sha256", SECRET_BYTES).update(`${id}.${ts}.${body}`).digest("base64")}`;
const headers = (h: Record<string, string>) => new Headers(h);

describe("Dodo configuration", () => {
  it("is off without a key, test unless asked for live_mode, and refuses a key from the other mode", () => {
    expect(dodoConfig({})).toBeNull();
    expect(dodoConfig({ DODO_PAYMENTS_API_KEY: "k" })?.mode).toBe("test");
    expect(dodoConfig({ DODO_PAYMENTS_API_KEY: "k", DODO_PAYMENTS_ENVIRONMENT: "live_mode" })?.baseUrl).toBe("https://live.dodopayments.com");
    expect(dodoConfig({ DODO_PAYMENTS_API_KEY: "dodo_test_x", DODO_PAYMENTS_ENVIRONMENT: "live_mode" })).toBeNull();
    expect(dodoConfig({ DODO_PAYMENTS_API_KEY: "dodo_live_x" })).toBeNull();
  });
  it("replaces Razorpay at checkout once set up, and never tells the UI a key", () => {
    const env = { RAZORPAY_KEY_ID: "rzp_live_a", RAZORPAY_KEY_SECRET: "s", DODO_PAYMENTS_API_KEY: "SECRETKEY", DODO_PAYMENTS_ENVIRONMENT: "live_mode" };
    const s = checkoutProviders(env);
    expect(s.dodo).toEqual(["month", "year"]);
    expect(s.razorpay).toEqual([]);
    expect(s.testMode).toBe(false);
    expect(JSON.stringify(s)).not.toMatch(/SECRETKEY/);
  });
});

describe("Dodo products and checkout", () => {
  it("sells FinTrack One at the plan price, tax included, renewing every period", () => {
    const b = productBody("month", "INR");
    expect(b.price).toMatchObject({ type: "recurring_price", currency: "INR", price: 14900, tax_inclusive: true, payment_frequency_interval: "Month", payment_frequency_count: 1, subscription_period_count: 20 });
    expect(productBody("year", "USD").price).toMatchObject({ currency: "USD", price: 2399, payment_frequency_interval: "Year" });
  });
  it("pins India to UPI-capable billing, carries the trial and the person, and turns off Dodo's own codes", () => {
    const b = checkoutBody({ productId: "pdt_abc123", currency: "INR", userId: "u1", email: "a@b.co", trialDays: 5, returnUrl: "https://x/r", cancelUrl: "https://x/c" });
    expect(b.billing_address).toEqual({ country: "IN" });
    expect(b.subscription_data.trial_period_days).toBe(5);
    expect(b.metadata).toEqual({ fintrack_user: "u1" });
    expect(b.feature_flags.allow_discount_code).toBe(false);
    expect("billing_address" in checkoutBody({ productId: "pdt_abc123", currency: "USD", userId: "u1", email: null, trialDays: 0, returnUrl: "r", cancelUrl: "c" })).toBe(false);
  });
});

describe("Dodo state", () => {
  const base = { subscription_id: "sub_abc123", product_id: "pdt_x", currency: "INR", created_at: "2026-12-30T10:00:00Z", next_billing_date: "2027-01-30T10:00:00Z", previous_billing_date: "2026-12-30T10:00:00Z" };
  it("an active subscription runs to its next billing date", () => {
    expect(dodoSubscriptionPatch({ ...base, status: "active" })).toMatchObject({ status: "active", current_period_end: "2027-01-30T10:00:00.000Z", started_at: "2026-12-30T10:00:00.000Z", cancel_at_period_end: false });
  });
  it("a cancelled one keeps access to the end of what was paid; on hold is past due; failed never started", () => {
    expect(dodoSubscriptionPatch({ ...base, status: "cancelled" })).toMatchObject({ status: "canceled", cancel_at_period_end: true, current_period_end: "2027-01-30T10:00:00.000Z" });
    expect(dodoSubscriptionPatch({ ...base, status: "on_hold" }).status).toBe("past_due");
    expect(dodoSubscriptionPatch({ ...base, status: "failed" })).toMatchObject({ status: "expired", started_at: null });
  });
  it("payments move to captured, failed or refunded", () => {
    expect(dodoPaymentPatch({ payment_id: "pay_abc123", status: "succeeded", total_amount: 14900, currency: "INR", created_at: "2026-12-30T10:00:00Z" })).toMatchObject({ status: "captured", amount_minor: 14900, paid_at: "2026-12-30T10:00:00.000Z" });
    expect(dodoPaymentPatch({ payment_id: "pay_abc123", status: "succeeded", refund_status: "full" })?.status).toBe("refunded");
    expect(dodoPaymentPatch({ payment_id: "pay_abc123", status: "failed" })?.status).toBe("failed");
  });
});

describe("Dodo webhook", () => {
  const now = new Date("2026-12-30T10:00:00Z");
  const ts = String(Math.floor(now.getTime() / 1000));
  const body = JSON.stringify({ type: "subscription.active", data: { subscription_id: "sub_abc123" } });
  it("accepts Dodo's Standard Webhooks signature and nothing else", () => {
    expect(verifyDodoWebhook(SECRET, body, headers({ "webhook-id": "msg_1", "webhook-timestamp": ts, "webhook-signature": sign("msg_1", ts, body) }), now)).toBe(true);
    expect(verifyDodoWebhook(SECRET, body, headers({ "webhook-id": "msg_1", "webhook-timestamp": ts, "webhook-signature": `v1,bad v1,${sign("msg_1", ts, body).slice(3)}` }), now)).toBe(true);
    expect(verifyDodoWebhook(SECRET, body + " ", headers({ "webhook-id": "msg_1", "webhook-timestamp": ts, "webhook-signature": sign("msg_1", ts, body) }), now)).toBe(false);
    expect(verifyDodoWebhook(SECRET, body, headers({ "webhook-id": "msg_2", "webhook-timestamp": ts, "webhook-signature": sign("msg_1", ts, body) }), now)).toBe(false);
    expect(verifyDodoWebhook(undefined, body, headers({ "webhook-id": "msg_1", "webhook-timestamp": ts, "webhook-signature": sign("msg_1", ts, body) }), now)).toBe(false);
  });
  it("refuses a delivery more than five minutes old", () => {
    const old = String(Number(ts) - 301);
    expect(verifyDodoWebhook(SECRET, body, headers({ "webhook-id": "msg_1", "webhook-timestamp": old, "webhook-signature": sign("msg_1", old, body) }), now)).toBe(false);
  });
  it("reads only well-formed ids from an event", () => {
    expect(dodoEventTarget({ type: "subscription.renewed", data: { subscription_id: "sub_abc123", payment_id: "pay_abc123" } })).toEqual({ subscriptionId: "sub_abc123", paymentId: "pay_abc123", userNote: null });
    expect(dodoEventTarget({ type: "payment.succeeded", data: { subscription_id: "../x", payment_id: "pay_abc123" } }).subscriptionId).toBeNull();
    expect(dodoEventTarget({ type: "dispute.opened", data: { payment_id: "pay_abc123" } })).toEqual({ subscriptionId: null, paymentId: null, userNote: null });
  });
  it("lists the events to switch on in Dodo", () => {
    expect(DODO_REQUIRED_EVENTS).toContain("subscription.active");
    expect(DODO_REQUIRED_EVENTS).toContain("payment.succeeded");
  });
});
