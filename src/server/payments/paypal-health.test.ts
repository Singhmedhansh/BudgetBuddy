import { describe, expect, it } from "vitest";
import { TRIAL_DAYS } from "@/config/plans";
import { PAYPAL_REQUIRED_EVENTS, paypalHealth } from "./paypal";
import type { PaypalConfig } from "./config";

const URL_OK = "https://getfintrack.online/api/webhooks/paypal";
const cfg: PaypalConfig = {
  clientId: "id",
  clientSecret: "secret",
  webhookId: "WH-1",
  mode: "live",
  baseUrl: "https://api-m.paypal.com",
  planIds: { month: "P-MONTH", year: "P-YEAR" },
  trialPlanIds: { month: "P-MT" },
};
const regular = (unit: string, value: string) => ({ tenure_type: "REGULAR", frequency: { interval_unit: unit, interval_count: 1 }, pricing_scheme: { fixed_price: { value, currency_code: "USD" } } });
const trial = { tenure_type: "TRIAL", frequency: { interval_unit: "DAY", interval_count: TRIAL_DAYS }, pricing_scheme: { fixed_price: { value: "0", currency_code: "USD" } } };
const bodies: Record<string, unknown> = {
  "P-MONTH": { status: "ACTIVE", billing_cycles: [regular("MONTH", "2.99")] },
  "P-MT": { status: "ACTIVE", billing_cycles: [trial, regular("MONTH", "2.99")] },
  "WH-1": { url: URL_OK, event_types: PAYPAL_REQUIRED_EVENTS.map((name) => ({ name })) },
};

function fake(calls: string[], tokenStatus = 200): typeof fetch {
  return (async (url: string | URL | Request, init?: RequestInit) => {
    const u = String(url);
    calls.push(`${init?.method ?? "GET"} ${u}`);
    if (u.endsWith("/v1/oauth2/token")) return new Response(JSON.stringify({ access_token: "t", expires_in: 60 }), { status: tokenStatus });
    const key = Object.keys(bodies).find((k) => u.endsWith(`/${k}`));
    return key ? new Response(JSON.stringify(bodies[key]), { status: 200 }) : new Response("{}", { status: 404 });
  }) as typeof fetch;
}

describe("paypalHealth", () => {
  it("checks each plan the way checkout does and the webhook, using reads only", async () => {
    const calls: string[] = [];
    const r = await paypalHealth(cfg, URL_OK, fake(calls));
    expect(r).toEqual({
      mode: "live",
      signIn: "ok",
      plans: { monthly: { check: "ok", price: "USD 2.99" }, yearly: { check: "not_found" }, monthlyTrial: { check: "ok", price: "USD 2.99" }, yearlyTrial: { check: "missing" } },
      webhook: "ok",
      missingEvents: [],
    });
    expect(calls.filter((c) => !c.endsWith("/v1/oauth2/token")).every((c) => c.startsWith("GET "))).toBe(true);
  });

  it("flags a webhook pointed at another address", async () => {
    const r = await paypalHealth(cfg, "https://elsewhere.example/api/webhooks/paypal", fake([]));
    expect(r.webhook).toBe("wrong_url");
  });

  it("names the events the webhook is missing", async () => {
    const saved = bodies["WH-1"];
    bodies["WH-1"] = { url: URL_OK, event_types: [{ name: "PAYMENT.SALE.COMPLETED" }] };
    const r = await paypalHealth(cfg, URL_OK, fake([]));
    bodies["WH-1"] = saved;
    expect(r.webhook).toBe("missing_events");
    expect(r.missingEvents).toContain("BILLING.SUBSCRIPTION.ACTIVATED");
    expect(r.missingEvents).not.toContain("PAYMENT.SALE.COMPLETED");
  });

  it("says the sign-in failed when the keys are refused", async () => {
    const r = await paypalHealth({ ...cfg, clientId: "other" }, URL_OK, fake([], 401));
    expect(r.signIn).toBe("failed");
    expect(r.plans.monthly.check).toBe("failed");
  });
});
