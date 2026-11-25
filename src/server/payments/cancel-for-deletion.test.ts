import { describe, expect, it } from "vitest";
import { stopSubscriptionsForDeletion } from "./cancel-for-deletion";
import type { PaypalConfig, RazorpayConfig } from "./config";
import type { Admin } from "./store";

const UID = "11111111-2222-4333-8444-555555555555";
const rz: RazorpayConfig = { keyId: "rzp_test_abc", keySecret: "s", webhookSecret: "w", mode: "sandbox", planIds: { month: "plan_M" } };
const pp: PaypalConfig = { clientId: "c", clientSecret: "s", webhookId: "w", mode: "sandbox", baseUrl: "https://api-m.sandbox.paypal.com", planIds: { month: "P-1" } };

type Row = { id: string; user_id: string; provider: "razorpay" | "paypal"; provider_subscription_id: string; status: string };
const row = (over: Partial<Row>): Row => ({ id: "r1", user_id: UID, provider: "razorpay", provider_subscription_id: "sub_1", status: "active", ...over });

/** A fake service-role client: one query chain for the subscriptions, and a recorder for billing_apply_event. */
function fakeAdmin(rows: Row[], opts: { applyFails?: boolean; selectFails?: boolean } = {}) {
  const events: Record<string, unknown>[] = [];
  const admin = {
    from: () => ({ select: () => ({ eq: () => ({ in: async (_c: string, statuses: string[]) => (opts.selectFails ? { data: null, error: { message: "x" } } : { data: rows.filter((r) => statuses.includes(r.status)), error: null }) }) }) }),
    rpc: async (name: string, args: Record<string, unknown>) => {
      if (name === "billing_apply_event") {
        events.push(args);
        return opts.applyFails ? { data: null, error: { message: "boom" } } : { data: "applied", error: null };
      }
      return { data: null, error: null };
    },
  } as unknown as Admin;
  return Object.assign(admin, { events });
}

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
/** Routes are matched on "METHOD path-substring"; every call is recorded so a test can prove what was (not) sent. */
function provider(routes: Record<string, () => Response>) {
  const calls: string[] = [];
  const f = (async (url: string, init?: RequestInit) => {
    const key = `${init?.method ?? "GET"} ${String(url).replace(/^https:\/\/[^/]+/, "")}`;
    if (String(url).includes("/oauth2/token")) return json({ access_token: "t", expires_in: 300 });
    calls.push(key + (init?.body ? ` ${init.body}` : ""));
    const hit = Object.keys(routes).find((k) => key.includes(k));
    return hit ? routes[hit]() : json({ error: "unrouted" }, 500);
  }) as unknown as typeof fetch;
  return Object.assign(f, { calls });
}

const stop = (admin: Admin, f: typeof fetch, over: { razorpay?: RazorpayConfig | null; paypal?: PaypalConfig | null } = {}) => stopSubscriptionsForDeletion(admin, UID, { fetcher: f, razorpay: rz, paypal: pp, ...over });

describe("stopping subscriptions before an account is deleted", () => {
  it("does nothing, and says ok, when the person has no subscription", async () => {
    const f = provider({});
    expect(await stop(fakeAdmin([]), f)).toEqual({ ok: true, stopped: 0 });
    expect(f.calls).toEqual([]);
  });

  it("cancels a running Razorpay subscription at once (not at cycle end) and records it", async () => {
    const f = provider({ "GET /v1/subscriptions/sub_1": () => json({ id: "sub_1", status: "active" }), "POST /v1/subscriptions/sub_1/cancel": () => json({ id: "sub_1", status: "cancelled" }) });
    const admin = fakeAdmin([row({})]);
    expect(await stop(admin, f)).toEqual({ ok: true, stopped: 1 });
    expect(f.calls.find((c) => c.includes("/cancel"))).toContain('"cancel_at_cycle_end":0');
    expect(admin.events[0]).toMatchObject({ p_provider: "razorpay", p_event_type: "user.account_deleted", p_subscription: { status: "canceled" } });
  });

  it.each(["authenticated", "pending", "halted"])("cancels a Razorpay subscription that is %s (it can still charge)", async (status) => {
    const f = provider({ "GET /v1/subscriptions/sub_1": () => json({ id: "sub_1", status }), "POST /v1/subscriptions/sub_1/cancel": () => json({ status: "cancelled" }) });
    expect(await stop(fakeAdmin([row({ status: "past_due" })]), f)).toEqual({ ok: true, stopped: 1 });
  });

  it.each(["created", "cancelled", "completed", "expired"])("does not call cancel for a Razorpay subscription that is already %s", async (status) => {
    const f = provider({ "GET /v1/subscriptions/sub_1": () => json({ id: "sub_1", status }) });
    expect(await stop(fakeAdmin([row({})]), f)).toEqual({ ok: true, stopped: 0 });
    expect(f.calls.some((c) => c.startsWith("POST"))).toBe(false);
  });

  it("treats a subscription Razorpay does not know as nothing to stop", async () => {
    const f = provider({ "GET /v1/subscriptions/sub_1": () => json({}, 404) });
    expect(await stop(fakeAdmin([row({})]), f)).toEqual({ ok: true, stopped: 0 });
  });

  it("skips a one-time prepaid order: it never renews and needs no provider call", async () => {
    const f = provider({});
    expect(await stop(fakeAdmin([row({ provider_subscription_id: "order_9" })]), f)).toEqual({ ok: true, stopped: 0 });
    expect(f.calls).toEqual([]);
  });

  it("cancels an active PayPal subscription", async () => {
    const f = provider({ "GET /v1/billing/subscriptions/I-1": () => json({ id: "I-1", status: "ACTIVE" }), "POST /v1/billing/subscriptions/I-1/cancel": () => json({}, 200) });
    const admin = fakeAdmin([row({ provider: "paypal", provider_subscription_id: "I-1" })]);
    expect(await stop(admin, f)).toEqual({ ok: true, stopped: 1 });
    expect(admin.events[0]).toMatchObject({ p_provider: "paypal" });
  });

  it.each(["SUSPENDED", "APPROVED"])("cancels a PayPal subscription that is %s", async (status) => {
    const f = provider({ "GET /v1/billing/subscriptions/I-1": () => json({ id: "I-1", status }), "POST /v1/billing/subscriptions/I-1/cancel": () => json({}, 200) });
    expect(await stop(fakeAdmin([row({ provider: "paypal", provider_subscription_id: "I-1" })]), f)).toEqual({ ok: true, stopped: 1 });
  });

  it.each(["CANCELLED", "EXPIRED", "APPROVAL_PENDING"])("does not call cancel for a PayPal subscription that is %s", async (status) => {
    const f = provider({ "GET /v1/billing/subscriptions/I-1": () => json({ id: "I-1", status }) });
    expect(await stop(fakeAdmin([row({ provider: "paypal", provider_subscription_id: "I-1" })]), f)).toEqual({ ok: true, stopped: 0 });
    expect(f.calls.some((c) => c.startsWith("POST /v1/billing/subscriptions"))).toBe(false);
  });

  it("an abandoned checkout that Razorpay still shows as authenticated is cancelled and marked expired", async () => {
    const f = provider({ "GET /v1/subscriptions/sub_1": () => json({ id: "sub_1", status: "authenticated" }), "POST /v1/subscriptions/sub_1/cancel": () => json({}) });
    const admin = fakeAdmin([row({ status: "pending" })]);
    expect(await stop(admin, f)).toEqual({ ok: true, stopped: 1 });
    expect(admin.events[0]).toMatchObject({ p_subscription: { status: "expired" } });
  });

  it("FAILS (so deletion is aborted) when the provider will not cancel", async () => {
    const f = provider({ "GET /v1/subscriptions/sub_1": () => json({ id: "sub_1", status: "active" }), "POST /v1/subscriptions/sub_1/cancel": () => json({ error: "x" }, 500) });
    expect(await stop(fakeAdmin([row({})]), f)).toEqual({ ok: false, reason: "provider_error" });
  });

  it("FAILS when the provider cannot be reached to check the state", async () => {
    const f = (async () => {
      throw new Error("network down");
    }) as unknown as typeof fetch;
    expect(await stop(fakeAdmin([row({})]), f)).toEqual({ ok: false, reason: "provider_error" });
  });

  it("FAILS when a subscription exists but that provider is not configured here", async () => {
    expect(await stop(fakeAdmin([row({})]), provider({}), { razorpay: null })).toEqual({ ok: false, reason: "not_configured" });
    expect(await stop(fakeAdmin([row({ provider: "paypal", provider_subscription_id: "I-1" })]), provider({}), { paypal: null })).toEqual({ ok: false, reason: "not_configured" });
  });

  it("FAILS when the subscriptions cannot be read", async () => {
    expect(await stop(fakeAdmin([], { selectFails: true }), provider({}))).toEqual({ ok: false, reason: "provider_error" });
  });

  it("stops at the first failure: a second subscription is not touched once one cannot be cancelled", async () => {
    const f = provider({ "GET /v1/subscriptions/sub_1": () => json({ id: "sub_1", status: "active" }), "POST /v1/subscriptions/sub_1/cancel": () => json({}, 500), "GET /v1/subscriptions/sub_2": () => json({ id: "sub_2", status: "active" }) });
    const out = await stop(fakeAdmin([row({}), row({ id: "r2", provider_subscription_id: "sub_2" })]), f);
    expect(out.ok).toBe(false);
    expect(f.calls.some((c) => c.includes("sub_2"))).toBe(false);
  });

  it("a failed bookkeeping write does not undo or block a cancellation the provider already made", async () => {
    const f = provider({ "GET /v1/subscriptions/sub_1": () => json({ id: "sub_1", status: "active" }), "POST /v1/subscriptions/sub_1/cancel": () => json({}) });
    expect(await stop(fakeAdmin([row({})], { applyFails: true }), f)).toEqual({ ok: true, stopped: 1 });
  });

  it("only reads chargeable subscriptions (an already-cancelled or expired row is never looked at)", async () => {
    const f = provider({});
    expect(await stop(fakeAdmin([row({ status: "canceled" }), row({ id: "r2", status: "expired" })]), f)).toEqual({ ok: true, stopped: 0 });
    expect(f.calls).toEqual([]);
  });
});
