import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { AUTH_CHARGE_MAX_MINOR } from "@/server/payments/razorpay";
import { AI_ALLOWANCE, AUTH_CHARGE_INR, ONE_FEATURES, planById, planIncludes, PLANS, type OneFeature } from "./plans";

describe("plan features: one list, enforced and advertised", () => {
  it("Free never includes a One feature, and anything unknown is treated as Free", () => {
    for (const f of Object.keys(ONE_FEATURES) as OneFeature[]) {
      expect(planIncludes("pro", f)).toBe(true);
      expect(planIncludes("free", f)).toBe(false);
      expect(planIncludes(null, f)).toBe(false);
      expect(planIncludes(undefined, f)).toBe(false);
      expect(planIncludes("enterprise" as never, f)).toBe(false);
    }
    expect(planIncludes("pro", "not-a-feature" as OneFeature)).toBe(false);
  });

  it("the One card lists exactly what the server gates, plus the bigger Finn allowance, and nothing else", () => {
    const one = planById("pro");
    const lines = one.features.filter((f) => f !== "Everything in Free");
    expect(lines).toEqual([
      ONE_FEATURES.forecast.label,
      `Finn, your money assistant: ${AI_ALLOWANCE.pro.questionsPerWindow} messages every ${AI_ALLOWANCE.pro.windowHours} hours (up to ${AI_ALLOWANCE.pro.questionsPerDay} a day)`,
      ONE_FEATURES.finnCharts.label,
    ]);
  });

  it("the Free card quotes the Free allowance from the same table the server enforces", () => {
    expect(planById("free").features).toContain(`Finn, your money assistant: ${AI_ALLOWANCE.free.questionsPerWindow} messages every ${AI_ALLOWANCE.free.windowHours} hours`);
  });

  it("has exactly the two plans", () => {
    expect(PLANS.map((p) => p.id)).toEqual(["free", "pro"]);
  });
});

/**
 * Words that promised something the product does not have (audit M4, P3-P7). If one of these features is ever built, it has to be
 * added to ONE_FEATURES, gated with planIncludes, and listed on the One card: only then may this list be edited.
 */
const BANNED_PROMISES = [/automation rules?/i, /downloadable reports?/i, /advanced analytics/i, /larger imports?/i, /smart categori[sz]ation/i, /reports? (are|is) (part of|in) (FinTrack )?One/i];

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) return sourceFiles(p);
    return /\.(tsx?|md)$/.test(name) && !/\.test\.tsx?$/.test(name) ? [p] : [];
  });
}

describe("copy never promises what the plan list does not deliver", () => {
  const files = [...sourceFiles(join(process.cwd(), "src")), join(process.cwd(), "README.md")];
  it.each(BANNED_PROMISES.map((r) => [String(r), r] as const))("no page, help article or legal text contains %s", (_label, re) => {
    const hits = files.filter((f) => re.test(readFileSync(f, "utf8"))).map((f) => f.replace(process.cwd(), ""));
    expect(hits).toEqual([]);
  });
});

describe("the trial authorisation charge: one number for the site, the legal pages and the code", () => {
  it("is the ₹5 Razorpay documents, and the server ceiling is derived from it and stays far below any real price", () => {
    expect(AUTH_CHARGE_INR).toBe(5);
    expect(AUTH_CHARGE_MAX_MINOR).toBeGreaterThanOrEqual(AUTH_CHARGE_INR * 100);
    const cheapest = Math.min(...planById("pro").prices.filter((p) => p.currency === "INR").map((p) => p.amountMinor));
    expect(AUTH_CHARGE_MAX_MINOR).toBeLessThan(cheapest / 5);
  });
  it("no copy quotes a different or vague amount", () => {
    for (const f of sourceFiles(join(process.cwd(), "src"))) {
      const text = readFileSync(f, "utf8");
      expect(/authori[sz]ation of up to/i.test(text), f).toBe(false);
      expect(/authori[sz]ation[^.]{0,40}₹(?!\$\{)\d/.test(text), `${f} hard-codes the amount`).toBe(false);
    }
  });
});

describe("upgradePriceLine: the price in the currency the person pays in", () => {
  it("shows rupees first in India and dollars everywhere else, from the plan's own prices", async () => {
    const { upgradePriceLine } = await import("./plans");
    const one = planById("pro");
    expect(upgradePriceLine(one, true)).toMatch(/^₹149 a month or ₹1,199 a year \(\$2\.99 or \$23\.99 outside India\)\. Cancel any time\.$/);
    const us = upgradePriceLine(one, false);
    expect(us).toBe("$2.99 a month or $23.99 a year. Cancel any time.");
    expect(us).not.toMatch(/₹|India/);
  });
});
