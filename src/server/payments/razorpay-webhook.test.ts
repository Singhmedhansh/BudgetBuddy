import { createHmac } from "node:crypto";
import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AUTH_CHARGE_MAX_MINOR, RAZORPAY_PAYMENT_EVENTS, RAZORPAY_REFUND_EVENTS, RAZORPAY_REQUIRED_EVENTS, RAZORPAY_SUBSCRIPTION_EVENTS, razorpayEventToBilling } from "./razorpay";
import type { BillingEvent } from "./types";

const UID = "11111111-2222-4333-8444-555555555555";
const T = 1_800_000_000; // the provider's own clock for every event below
const first = (p: BillingEvent["payment"]) => (Array.isArray(p) ? p[0] : p);

const sub = (over: Record<string, unknown> = {}) => ({ id: "sub_1", plan_id: "plan_M", status: "active", customer_id: "cust_1", current_start: T, current_end: T + 2_592_000, start_at: T - 86_400, paid_count: 1, notes: { user_id: UID }, ...over });
const pay = (over: Record<string, unknown> = {}) => ({ id: "pay_1", amount: 14900, currency: "INR", status: "captured", order_id: "order_1", created_at: T + 5, ...over });
const subEvent = (event: string, s = sub(), p?: Record<string, unknown>) => ({ event, created_at: T, payload: { subscription: { entity: s }, ...(p ? { payment: { entity: p } } : {}) } });
const payEvent = (event: string, over: Record<string, unknown> = {}) => ({ event, created_at: T, payload: { payment: { entity: pay(over) } } });

describe("Razorpay webhook events: the inventory the dashboard must match", () => {
  it("lists exactly the ten subscription events, two payment events and two refund events Razorpay documents for this flow", () => {
    expect([...RAZORPAY_SUBSCRIPTION_EVENTS].sort()).toEqual(["subscription.activated", "subscription.authenticated", "subscription.cancelled", "subscription.charged", "subscription.completed", "subscription.halted", "subscription.paused", "subscription.pending", "subscription.resumed", "subscription.updated"]);
    expect([...RAZORPAY_PAYMENT_EVENTS]).toEqual(["payment.captured", "payment.failed"]);
    expect([...RAZORPAY_REFUND_EVENTS]).toEqual(["refund.created", "refund.processed"]);
    expect(RAZORPAY_REQUIRED_EVENTS).toHaveLength(14);
  });

  it("every required event is handled (a payload for it produces a ledger or subscription change)", () => {
    const bodies: Record<string, unknown> = {
      "subscription.authenticated": subEvent("subscription.authenticated", sub({ status: "authenticated", start_at: T + 5 * 86_400, current_start: null, current_end: null })),
      "subscription.activated": subEvent("subscription.activated"),
      "subscription.charged": subEvent("subscription.charged", sub(), pay()),
      "subscription.pending": subEvent("subscription.pending", sub({ status: "pending" })),
      "subscription.halted": subEvent("subscription.halted", sub({ status: "halted" })),
      "subscription.paused": subEvent("subscription.paused", sub({ status: "paused" })),
      "subscription.resumed": subEvent("subscription.resumed"),
      "subscription.cancelled": subEvent("subscription.cancelled", sub({ status: "cancelled" })),
      "subscription.completed": subEvent("subscription.completed", sub({ status: "completed" })),
      "subscription.updated": subEvent("subscription.updated"),
      "payment.captured": payEvent("payment.captured"),
      "payment.failed": payEvent("payment.failed", { status: "failed", error_description: "Card declined" }),
      "refund.created": payEvent("refund.created", { refund_status: "partial" }),
      "refund.processed": payEvent("refund.processed", { refund_status: "full" }),
    };
    expect(Object.keys(bodies).sort()).toEqual([...RAZORPAY_REQUIRED_EVENTS].sort());
    for (const [event, body] of Object.entries(bodies)) {
      const e = razorpayEventToBilling(body, `evt_${event}`);
      expect(e, event).not.toBeNull();
      expect(e!.provider).toBe("razorpay");
      expect(e!.eventId).toBe(`evt_${event}`);
      expect(e!.eventType).toBe(event);
      expect(e!.eventAt.toISOString()).toBe(new Date(T * 1000).toISOString());
      expect(e!.subscription !== null || e!.payment !== null, event).toBe(true);
    }
  });
});

describe("Razorpay webhook events: what each one does", () => {
  it("subscription.authenticated with a first charge in the future is a trial: access to that date, no payment recorded", () => {
    const e = razorpayEventToBilling(subEvent("subscription.authenticated", sub({ status: "authenticated", start_at: T + 5 * 86_400, current_start: null, current_end: null })), "e")!;
    expect(e.subscription).toMatchObject({ provider_subscription_id: "sub_1", status: "active", current_period_end: new Date((T + 5 * 86_400) * 1000).toISOString() });
    expect(e.payment).toBeNull();
    expect(e.userId).toBe(UID);
  });

  it("subscription.authenticated without a future start is only pending (nothing is granted before a payment)", () => {
    const e = razorpayEventToBilling(subEvent("subscription.authenticated", sub({ status: "authenticated", start_at: T - 60 })), "e")!;
    expect(e.subscription?.status).toBe("pending");
  });

  it("subscription.activated and .resumed turn access on with the paid-through date from Razorpay", () => {
    for (const ev of ["subscription.activated", "subscription.resumed"]) {
      expect(razorpayEventToBilling(subEvent(ev), "e")!.subscription).toMatchObject({ status: "active", current_period_end: new Date((T + 2_592_000) * 1000).toISOString() });
    }
  });

  it("subscription.charged records the renewal payment against the subscription, and keeps access on", () => {
    const e = razorpayEventToBilling(subEvent("subscription.charged", sub(), pay({ id: "pay_renew", status: "captured" })), "e")!;
    expect(e.subscription?.status).toBe("active");
    expect(first(e.payment)).toMatchObject({ provider_payment_id: "pay_renew", provider_subscription_id: "sub_1", amount_minor: 14900, currency: "INR", status: "captured" });
    // an authorised-but-not-captured charge is not recorded as paid
    expect(first(razorpayEventToBilling(subEvent("subscription.charged", sub(), pay({ status: "authorized" })), "e")!.payment)?.status).toBe("authorized");
  });

  it("subscription.pending and .halted put the subscription in grace (past_due) and write ONE failed row per renewal", () => {
    const a = razorpayEventToBilling(subEvent("subscription.pending", sub({ status: "pending", paid_count: 2 })), "a")!;
    const b = razorpayEventToBilling(subEvent("subscription.halted", sub({ status: "halted", paid_count: 2 })), "b")!;
    expect(a.subscription?.status).toBe("past_due");
    expect(b.subscription?.status).toBe("past_due");
    expect(first(a.payment)).toMatchObject({ provider_payment_id: "renewal_failed:sub_1:2", status: "failed" });
    expect(first(b.payment)?.provider_payment_id).toBe("renewal_failed:sub_1:2");
  });

  it("subscription.paused is past_due; .cancelled records when; .completed expires", () => {
    expect(razorpayEventToBilling(subEvent("subscription.paused", sub({ status: "paused" })), "e")!.subscription?.status).toBe("past_due");
    const c = razorpayEventToBilling(subEvent("subscription.cancelled", sub({ status: "cancelled" })), "e")!;
    expect(c.subscription).toMatchObject({ status: "canceled", canceled_at: new Date(T * 1000).toISOString() });
    expect(razorpayEventToBilling(subEvent("subscription.completed", sub({ status: "completed" })), "e")!.subscription?.status).toBe("expired");
  });

  it("subscription.updated mirrors Razorpay's own status and never invents one", () => {
    expect(razorpayEventToBilling(subEvent("subscription.updated", sub({ status: "active" })), "e")!.subscription?.status).toBe("active");
    expect(razorpayEventToBilling(subEvent("subscription.updated", sub({ status: "halted" })), "e")!.subscription?.status).toBe("past_due");
    expect(razorpayEventToBilling(subEvent("subscription.updated", sub({ status: "mystery" })), "e")).toBeNull();
  });

  it("payment.captured and payment.failed move the ledger row for that payment and touch no subscription", () => {
    const ok = razorpayEventToBilling(payEvent("payment.captured"), "e")!;
    expect(ok.subscription).toBeNull();
    expect(ok.userId).toBeNull(); // the database finds the person through the payment on record
    expect(first(ok.payment)).toMatchObject({ provider_payment_id: "pay_1", status: "captured", amount_minor: 14900 });
    const bad = razorpayEventToBilling(payEvent("payment.failed", { status: "failed", error_description: "Insufficient funds" }), "e")!;
    expect(first(bad.payment)).toMatchObject({ status: "failed", failure_reason: "Insufficient funds" });
  });

  it("refund.created and refund.processed mark a partial or a full refund on the payment", () => {
    expect(first(razorpayEventToBilling(payEvent("refund.created", { refund_status: "partial" }), "e")!.payment)?.status).toBe("partially_refunded");
    expect(first(razorpayEventToBilling(payEvent("refund.processed", { refund_status: "full" }), "e")!.payment)?.status).toBe("refunded");
    expect(first(razorpayEventToBilling(payEvent("refund.processed", { refund_status: "partial" }), "e")!.payment)?.status).toBe("partially_refunded");
    // a refund event that does not say how much was refunded is not guessed at
    expect(razorpayEventToBilling(payEvent("refund.created", {}), "e")).toBeNull();
  });
});

describe("Razorpay webhook events: what is ignored", () => {
  it.each(["payment.authorized", "payment.dispute.created", "payment.dispute.lost", "order.paid", "invoice.paid", "refund.failed", "refund.speed_changed", "subscription.some_future_event", "payout.processed", ""])("%s is acknowledged and changes nothing", (event) => {
    expect(razorpayEventToBilling({ event, created_at: T, payload: { subscription: { entity: sub() }, payment: { entity: pay({ refund_status: "full" }) } } }, "e")).toBeNull();
  });

  it("the small authentication charge for a trial, and its automatic refund, are never purchases", () => {
    for (const amount of [100, 500, AUTH_CHARGE_MAX_MINOR]) {
      for (const ev of ["payment.captured", "payment.failed", "refund.created", "refund.processed"]) {
        expect(razorpayEventToBilling(payEvent(ev, { amount, refund_status: "full" }), "e"), `${ev} ${amount}`).toBeNull();
      }
    }
    expect(razorpayEventToBilling(payEvent("payment.captured", { amount: AUTH_CHARGE_MAX_MINOR + 1 }), "e")).not.toBeNull();
  });

  it("a malformed body, a missing entity or a wrong type never throws", () => {
    for (const body of [null, undefined, 5, "x", [], {}, { event: "subscription.charged" }, { event: "payment.captured", payload: {} }, { event: "subscription.activated", payload: { subscription: {} } }]) {
      expect(() => razorpayEventToBilling(body, "e")).not.toThrow();
      expect(razorpayEventToBilling(body, "e")).toBeNull();
    }
  });
});

// ───────── the route: signature, retries, duplicates ─────────
const applyBillingEvent = vi.fn<(...a: unknown[]) => Promise<string>>();
vi.mock("@/server/admin", () => ({ createAdminClient: () => ({}) }));
vi.mock("@/server/payments/store", () => ({ applyBillingEvent: (...a: unknown[]) => applyBillingEvent(...a) }));

const SECRET = "whsec_test_value";
const send = async (body: string, headers: Record<string, string> = {}, secret = SECRET) => {
  const { POST } = await import("@/app/api/webhooks/razorpay/route");
  const sig = createHmac("sha256", secret).update(body).digest("hex");
  const req = new NextRequest("http://localhost/api/webhooks/razorpay", { method: "POST", body, headers: { "x-razorpay-signature": sig, "x-razorpay-event-id": "evt_1", ...headers } });
  const res = await POST(req);
  return { status: res.status, json: await res.json() };
};

describe("Razorpay webhook route", () => {
  beforeEach(() => {
    process.env.RAZORPAY_WEBHOOK_SECRET = SECRET;
    applyBillingEvent.mockReset();
    applyBillingEvent.mockResolvedValue("applied");
  });
  const body = JSON.stringify(subEvent("subscription.activated"));

  it("answers 503 and changes nothing until the webhook secret exists", async () => {
    delete process.env.RAZORPAY_WEBHOOK_SECRET;
    expect((await send(body)).status).toBe(503);
    expect(applyBillingEvent).not.toHaveBeenCalled();
  });

  it("rejects a bad or missing signature with 400, and records nothing", async () => {
    expect((await send(body, {}, "some-other-secret")).status).toBe(400);
    expect((await send(body, { "x-razorpay-signature": "" })).status).toBe(400);
    expect(applyBillingEvent).not.toHaveBeenCalled();
  });

  it("logs one line for every delivery, including refused ones, and nothing personal", async () => {
    const info = vi.spyOn(console, "info").mockImplementation(() => undefined);
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    await send(body, {}, "some-other-secret");
    expect(JSON.parse(warn.mock.calls[0][0] as string)).toMatchObject({ event: "billing.webhook", provider: "razorpay", result: "invalid_signature", status: 400 });
    await send(body);
    const ok = JSON.parse(info.mock.calls[0][0] as string);
    expect(ok).toMatchObject({ provider: "razorpay", result: "applied", status: 200, type: "subscription.activated", eventId: "evt_1" });
    expect(JSON.stringify([info.mock.calls, warn.mock.calls])).not.toMatch(/@|email|contact/i);
    vi.restoreAllMocks();
  });

  it("signs the RAW body: any change to it after signing is rejected", async () => {
    const { POST } = await import("@/app/api/webhooks/razorpay/route");
    const sig = createHmac("sha256", SECRET).update(body).digest("hex");
    const req = new NextRequest("http://localhost/api/webhooks/razorpay", { method: "POST", body: body.replace("sub_1", "sub_2"), headers: { "x-razorpay-signature": sig, "x-razorpay-event-id": "e" } });
    expect((await POST(req)).status).toBe(400);
  });

  it("needs Razorpay's event id (it is the idempotency key)", async () => {
    expect((await send(body, { "x-razorpay-event-id": "" })).status).toBe(400);
    expect(applyBillingEvent).not.toHaveBeenCalled();
  });

  it("a signed but unreadable body is a 400", async () => {
    expect((await send("not json")).status).toBe(400);
  });

  it("applies a handled event once, with Razorpay's event id", async () => {
    const r = await send(body);
    expect(r).toEqual({ status: 200, json: { ok: true, outcome: "applied" } });
    expect(applyBillingEvent).toHaveBeenCalledTimes(1);
    expect(applyBillingEvent.mock.calls[0][1]).toMatchObject({ eventId: "evt_1", eventType: "subscription.activated" });
  });

  it("a redelivery is a harmless duplicate", async () => {
    applyBillingEvent.mockResolvedValueOnce("duplicate");
    expect(await send(body)).toEqual({ status: 200, json: { ok: true, duplicate: true } });
  });

  it("an event type we do not act on is acknowledged (200) without touching the database", async () => {
    expect(await send(JSON.stringify({ event: "payment.authorized", created_at: T, payload: { payment: { entity: pay() } } }))).toEqual({ status: 200, json: { ok: true, ignored: true } });
    expect(applyBillingEvent).not.toHaveBeenCalled();
  });

  it("a database failure is a 500, so Razorpay retries it", async () => {
    applyBillingEvent.mockRejectedValueOnce(new Error("db down"));
    expect((await send(body)).status).toBe(500);
  });
});
