import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

let entitlementRow: Record<string, unknown> | null = null;
let country = "IN";
const forecastBasis = vi.fn(async () => {
  throw new Error("SENTINEL: the forecast was computed");
});
vi.mock("@/server/forecast", () => ({ forecastBasis: (...a: unknown[]) => (forecastBasis as (...x: unknown[]) => unknown)(...a) }));
vi.mock("@/server/context", () => ({
  requireSpace: async () => ({
    space: { id: "s1", currency: "INR" },
    profile: { country },
    supabase: { from: () => ({ select: () => ({ maybeSingle: async () => ({ data: entitlementRow }) }) }) },
  }),
}));
vi.mock("@/lib/format-prefs", () => ({ getFormatPrefs: () => ({ numberLocale: "en-IN" }), formatInstant: () => "" }));

import ForecastPage from "./page";

const soon = (days: number) => new Date(Date.now() + days * 864e5).toISOString();
const render = async () => renderToStaticMarkup(await ForecastPage({ searchParams: Promise.resolve({}) }));

describe("the forecast is a FinTrack One feature, decided on the server", () => {
  beforeEach(() => {
    forecastBasis.mockClear();
    entitlementRow = null;
    country = "IN";
  });

  it("a Free person gets an invitation to upgrade (not an error), and none of their figures are read", async () => {
    const html = await render();
    expect(html).toContain("Forecasting is part of FinTrack One");
    expect(html).toContain("the first 5 days are free");
    expect(html).toContain('href="/app/billing"');
    expect(html).toContain('href="/app"'); // the way back stays open
    expect(html).not.toMatch(/error|something went wrong|forbidden|not allowed/i);
    expect(forecastBasis).not.toHaveBeenCalled();
  });

  it("shows the US subscription price based on billing country", async () => {
    country = "US";
    expect(await render()).toContain("$2.99 a month");
  });

  it.each([
    ["an expired One plan", { plan: "pro", status: "active", current_period_end: soon(-2) }],
    ["a cancelled plan whose paid period is over", { plan: "pro", status: "canceled", current_period_end: soon(-1) }],
    ["a failed renewal past the 7-day grace", { plan: "pro", status: "past_due", current_period_end: soon(-10) }],
    ["a One row with no end date", { plan: "pro", status: "active", current_period_end: null }],
    ["a row that says free", { plan: "free", status: "active", current_period_end: soon(30) }],
  ])("%s is Free", async (_n, row) => {
    entitlementRow = row;
    expect(await render()).toContain("Forecasting is part of FinTrack One");
    expect(forecastBasis).not.toHaveBeenCalled();
  });

  it.each([
    ["a paid plan", { plan: "pro", status: "active", current_period_end: soon(20) }],
    ["a trial", { plan: "pro", status: "trialing", current_period_end: soon(3) }],
    ["a failed renewal inside the grace period", { plan: "pro", status: "past_due", current_period_end: soon(-3) }],
    ["a cancelled plan still inside the period already paid for", { plan: "pro", status: "canceled", current_period_end: soon(10) }],
  ])("%s gets the forecast (it is computed)", async (_n, row) => {
    entitlementRow = row;
    await expect(render()).rejects.toThrow("SENTINEL");
    expect(forecastBasis).toHaveBeenCalledTimes(1);
  });
});
