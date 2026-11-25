import { describe, expect, it, vi } from "vitest";
import { ask, type UsageStore } from "./assistant";
import { readAiConfig } from "./config";
import type { Facts } from "./grounding";
import { reconcileWithVisuals, visualsNote } from "./reconcile";
import type { RouterResult } from "./router";
import { buildVisuals, isOneFigureQuestion, type Visual } from "./visuals";

const FACTS = {
  asOf: "2026-11-25",
  space: { name: "Home", currency: "INR", sample: false },
  netWorth: "1080.00",
  held: "1200.00",
  owed: "0.00",
  accounts: [],
  thisMonth: { label: "November 2026", income: "1000.00", spending: "120.00", net: "880.00", keptPercent: 88 },
  topCategories: [{ name: "Food", amount: "120.00", percent: 100 }],
  categories: [{ name: "Food", thisMonth: "120.00", lastMonth: "0.00", changePercent: null, avg3m: "40.00" }],
  budgets: [],
} as Facts;

const donut: Visual = { type: "donut", title: "Where your money went in November 2026", items: [{ label: "Food", value: 120, display: "₹120" }] };

describe("one-number questions do not get a chart", () => {
  it.each([
    "how much did I spend on food this month?",
    "How much did I spend this month?",
    "what is my spending this month",
    "how much did I save this month",
    "what did I spend on food",
  ])("%s", (q) => {
    expect(isOneFigureQuestion(q)).toBe(true);
    expect(buildVisuals(q, FACTS).filter((v) => v.type === "donut")).toEqual([]);
  });

  it.each([
    "show my spending by category as a chart",
    "where did my money go this month?",
    "give me a breakdown of my spending",
    "how much did I spend on each category? show a pie chart",
    "compare my spending to last month",
  ])("%s still gets the picture", (q) => {
    expect(buildVisuals(q, FACTS).some((v) => v.type === "donut" || v.type === "columns")).toBe(true);
  });
});

describe("reconcileWithVisuals", () => {
  it("removes advice to make the chart elsewhere when the chart is shown", () => {
    const r = reconcileWithVisuals(
      "Food is ₹120.00 this month. Copy this table into Excel or Google Sheets to make a chart. That is all of your spending.",
      [donut],
    );
    expect(r.removed).toBe(1);
    expect(r.text).toBe("Food is ₹120.00 this month. That is all of your spending.");
  });
  it("removes 'I cannot draw charts' when one is shown", () => {
    const r = reconcileWithVisuals("I can't create a chart here. Food is ₹120.00.", [donut]);
    expect(r.text).toBe("Food is ₹120.00.");
  });
  it("removes a pointer to a chart that is not there", () => {
    for (const bad of ["The chart below shows where it went.", "Here is a chart of your spending.", "See the chart above for details.", "I've created a chart for you."]) {
      const r = reconcileWithVisuals(`Food is ₹120.00. ${bad}`, []);
      expect(r.text, bad).toBe("Food is ₹120.00.");
    }
  });
  it("leaves an honest answer alone, with or without a chart", () => {
    const t = "Food is ₹120.00 this month, all of your spending.";
    expect(reconcileWithVisuals(t, [donut])).toEqual({ text: t, removed: 0 });
    expect(reconcileWithVisuals(t, [])).toEqual({ text: t, removed: 0 });
    const t2 = "The chart below shows it.";
    expect(reconcileWithVisuals(t2, [donut])).toEqual({ text: t2, removed: 0 });
  });
  it("a plan without charts shows an upgrade card, which is not a chart", () => {
    const upgrade: Visual = { type: "upgrade", title: "t", body: "b", cta: "c", href: "/app/billing" };
    expect(reconcileWithVisuals("The chart below shows it. Food is ₹120.00.", [upgrade]).text).toBe("Food is ₹120.00.");
  });
  it("the note tells the model what is and is not shown", () => {
    expect(visualsNote([donut])).toMatch(/CHART is drawn/);
    expect(visualsNote([donut])).toMatch(/Never tell the person to copy/);
    expect(visualsNote([])).toMatch(/NO CHART/);
  });
});

const result = (text: string): RouterResult => ({ text, promptTokens: 1, completionTokens: 1, provider: "groq", model: "m", attempts: 1, fallbacks: 0, rateLimited: 0 });
function run(q: string, text: string, charts: boolean) {
  const usage: UsageStore = { reserve: async () => ({ allowed: true as const, id: 1 }), settle: async () => undefined };
  const seen: string[] = [];
  const generate = vi.fn(async (_c: unknown, req: { system: string }) => {
    seen.push(req.system);
    return result(text);
  });
  const done = ask(q, {
    config: readAiConfig({ AI_ENABLED: "true", GROQ_API_KEYS: "k" }),
    usage,
    loadFacts: async () => FACTS,
    generate: generate as never,
    charts,
  });
  return { done, seen };
}

describe("show my spending by category as a chart", () => {
  const Q = "show my spending by category as a chart";
  const MODEL =
    "[A] Food is ₹120.00 this month, all of your spending. Copy this table into Excel or Google Sheets to make a chart.";

  it("One plan: the chart is drawn, the model was told so, and the Excel advice is gone", async () => {
    const x = run(Q, MODEL, true);
    const r = await x.done;
    expect(x.seen[0]).toMatch(/A CHART is drawn/);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.visuals?.some((v) => v.type === "donut")).toBe(true);
    expect(r.answer).toBe("Food is ₹120.00 this month, all of your spending.");
    expect(r.answer).not.toMatch(/excel|sheets/i);
  });

  it("Free plan: no chart is drawn (an upgrade card instead), the model is told, and no sentence points at a chart", async () => {
    const x = run(Q, "[A] Food is ₹120.00 this month. The chart below shows where it went.", false);
    const r = await x.done;
    expect(x.seen[0]).toMatch(/NO CHART/); // the plan is applied before the model is told
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.visuals?.some((v) => v.type === "donut")).toBe(false);
    expect(r.visuals?.some((v) => v.type === "upgrade")).toBe(true);
    expect(r.answer).not.toMatch(/chart below/i);
  });

  it("a one-number question: no donut on any plan, and the answer is just the number", async () => {
    for (const charts of [true, false]) {
      const x = run("how much did I spend on food this month?", "[A] You spent ₹120.00 on Food this month.", charts);
      const r = await x.done;
      expect(r.ok && r.visuals?.some((v) => v.type === "donut" || v.type === "upgrade")).toBe(false);
      expect(r.ok && r.answer).toBe("You spent ₹120.00 on Food this month.");
      expect(x.seen[0]).toMatch(/NO CHART/);
    }
  });
});
