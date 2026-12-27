import { describe, expect, it } from "vitest";
import { paypalHealth } from "./paypal";
import type { PaypalConfig } from "./config";

const cfg: PaypalConfig = {
  clientId: "id",
  clientSecret: "secret",
  webhookId: "WH-1",
  mode: "live",
  baseUrl: "https://api-m.paypal.com",
  planIds: { month: "P-MONTH", year: "P-YEAR" },
  trialPlanIds: { month: "P-MT" },
};

const fake = (routes: Record<string, number>): typeof fetch =>
  (async (url: string | URL | Request) => {
    const u = String(url);
    if (u.endsWith("/v1/oauth2/token")) return new Response(JSON.stringify({ access_token: "t", expires_in: 60 }), { status: routes.token ?? 200 });
    const hit = Object.entries(routes).find(([k]) => u.includes(k));
    return new Response("{}", { status: hit ? hit[1] : 200 });
  }) as typeof fetch;

describe("paypalHealth", () => {
  it("reports each plan and the webhook without creating anything", async () => {
    const calls: string[] = [];
    const f = fake({ "P-YEAR": 404 });
    const r = await paypalHealth(cfg, (async (url: string | URL | Request, init?: RequestInit) => {
      calls.push(`${init?.method ?? "GET"} ${String(url)}`);
      return f(url, init);
    }) as typeof fetch);
    expect(r).toEqual({ mode: "live", signIn: "ok", plans: { monthly: "found", yearly: "not_found", monthlyTrial: "found", yearlyTrial: "missing" }, webhook: "found" });
    expect(calls.filter((c) => !c.endsWith("/v1/oauth2/token")).every((c) => c.startsWith("GET "))).toBe(true);
  });

  it("says the sign-in failed when the keys are refused", async () => {
    const r = await paypalHealth({ ...cfg, clientId: "other" }, fake({ token: 401 }));
    expect(r.signIn).toBe("failed");
    expect(r.plans.monthly).toBe("failed");
  });
});
