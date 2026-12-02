import { beforeEach, describe, expect, it, vi } from "vitest";
import { resolveFinnIntent } from "./intent";
import { draftForIntent, runFinnTool } from "./intent-tools";
import { listAccounts, listBudgets, listCategories, listTransactions, postingsInRange } from "@/server/queries";
import { calendarEvents } from "@/server/planning";
import { forecastBasis } from "@/server/forecast";
import { ask } from "./assistant";
import { readAiConfig } from "./config";
import { parseReadOnlyIntent } from "./intent-fallback";

vi.mock("@/server/queries", () => ({ listAccounts: vi.fn(), listBudgets: vi.fn(), listCategories: vi.fn(), listTransactions: vi.fn(), postingsInRange: vi.fn() }));
vi.mock("@/server/forecast", () => ({ forecastBasis: vi.fn() }));
vi.mock("@/server/planning", () => ({ calendarEvents: vi.fn() }));

const ctx = { space: { currency: "INR" }, profile: { timezone: "Asia/Kolkata" } } as Parameters<typeof runFinnTool>[1];
const now = new Date("2026-11-25T10:00:00Z");

beforeEach(() => vi.resetAllMocks());

describe("Finn's first ledger tools", () => {
  it("dates recent transactions in the person's timezone on either side of UTC midnight", async () => {
    vi.mocked(listTransactions).mockResolvedValue([{ type: "expense", amount: 100, currency: "INR", merchant: null, description: null, occurred_at: "2026-11-24T20:00:00Z", categoryName: null, accountNames: [] }] as never);
    const intent = resolveFinnIntent("show my recent transactions");
    expect((await runFinnTool(intent, ctx, "free", now))?.answer).toContain("2026-11-25");
    const us = { ...ctx, profile: { timezone: "America/Los_Angeles" } } as typeof ctx;
    vi.mocked(listTransactions).mockResolvedValue([{ type: "expense", amount: 100, currency: "INR", merchant: null, description: null, occurred_at: "2026-11-25T02:00:00Z", categoryName: null, accountNames: [] }] as never);
    expect((await runFinnTool(intent, us, "free", now))?.answer).toContain("2026-11-24");
  });
  it("lists the actual merchant per recent entry without borrowing one from another row", async () => {
    vi.mocked(listTransactions).mockResolvedValue([
      { type: "expense", amount: 1240, currency: "INR", merchant: null, description: "Coffee", occurred_at: "2026-11-24T12:00:00Z", categoryName: "Dining", accountNames: ["Card"] },
      { type: "expense", amount: 2000, currency: "INR", merchant: "Starbucks", description: null, occurred_at: "2026-11-23T12:00:00Z", categoryName: null, accountNames: ["Card"] },
    ] as never);
    const intent = resolveFinnIntent("show my recent transactions");
    expect(intent.kind).toBe("get_transactions");
    const result = await runFinnTool(intent, ctx, "free", now);
    const lines = result!.answer.split("\n");
    expect(lines.find((line) => line.includes("12.40"))).not.toMatch(/Starbucks/);
    expect(lines.find((line) => line.includes("20.00"))).toMatch(/Starbucks/);
  });
  it("classifies unfamiliar phrasing within one reservation and runs the scoped tool", async () => {
    const loadFacts = vi.fn();
    const reserve = vi.fn(async () => ({ allowed: true as const, id: 1 }));
    const settle = vi.fn(async () => undefined);
    const generate = vi.fn(async () => ({ text: '{"kind":"get_spending","period":{"kind":"calendar","month":10},"categories":[],"breakdown":false}', provider: "groq" as const, model: "fixture", attempts: 1, fallbacks: 0, rateLimited: 0, promptTokens: 30, completionTokens: 15 }));
    const runReadOnlyIntent = vi.fn(async () => ({ ok: true as const, verified: true as const, source: "figures" as const, answer: "October spending: INR 120" }));
    const result = await ask("Mere recorded kharche ka October ka total nikaal do", {
      config: readAiConfig({ AI_ENABLED: "true", GROQ_API_KEYS: "fixture" }), usage: { reserve, settle }, loadFacts, generate, runReadOnlyIntent,
    });
    expect(result).toMatchObject({ ok: true, answer: "October spending: INR 120" });
    expect(loadFacts).not.toHaveBeenCalled();
    expect(reserve).toHaveBeenCalledTimes(1);
    expect(settle).toHaveBeenCalledWith(1, expect.objectContaining({ status: "ok", promptTokens: 30, attempts: 1 }));
    expect(runReadOnlyIntent).toHaveBeenCalledWith(expect.objectContaining({ kind: "get_spending" }));
  });

  it("rejects requests for writes and out-of-range tool arguments from the model", () => {
    expect(parseReadOnlyIntent('{"kind":"draft_transaction"}')).toBeNull();
    expect(parseReadOnlyIntent('{"kind":"get_upcoming","days":1000,"kinds":["bill"]}')).toBeNull();
    expect(parseReadOnlyIntent('{"kind":"get_balances","spaceId":"another-space"}')).toBeNull();
  });

  it("carries an account filter and category from a period comparison into a follow-up", () => {
    const original = "Compare my spending on Food November with October using HDFC Savings";
    expect(resolveFinnIntent(original)).toMatchObject({ account: "HDFC Savings", compare: { month: 10 } });
    const next = resolveFinnIntent("Aur September ka?", [{ role: "user", content: original }]);
    expect(next).toMatchObject({ kind: "get_spending", period: { month: 9 }, categories: ["Food"], account: "HDFC Savings" });
    expect(next).toHaveProperty("compare", undefined);
  });

  it("answers planning questions from calendar and budget records", async () => {
    vi.mocked(calendarEvents).mockResolvedValue([
      { kind: "bill", title: "Internet", amount: 99900, date: "2026-11-27", nature: "scheduled", href: "/app/bills" },
      { kind: "bill", title: "Already settled", amount: 50000, date: "2026-11-28", nature: "actual", href: "/app/bills" },
      { kind: "income", title: "Salary", amount: 700000, date: "2026-11-29", nature: "scheduled", href: "/app/income" },
    ]);
    const bills = await runFinnTool(resolveFinnIntent("Show upcoming bills in the next 5 days"), ctx, "free", now);
    expect(calendarEvents).toHaveBeenCalledWith(ctx, "2026-11-25", "2026-11-29");
    expect(bills?.answer).toMatch(/2026-11-27.*Internet.*999\.00/);
    expect(bills?.answer).not.toMatch(/settled|Salary/);
    const status = { remaining: -5000, allocated: 50000, actual: 55000, committed: 0, overBudget: 5000, forecast: 55000, usedRatio: 1.1 };
    vi.mocked(listBudgets).mockResolvedValue([{ id: "b", name: "Home", warnAt: 80, rollover: false, carriedFrom: "October 2026", total: status, lines: [{ categoryId: "food", categoryName: "Food", status, level: "over", carried: 0 }] }]);
    const budgets = await runFinnTool(resolveFinnIntent("How are my budgets doing?"), ctx, "free", now);
    expect(budgets?.answer).toMatch(/Food.*50\.00 over budget/);
  });
  it("keeps the category when a Hinglish follow-up changes the month", () => {
    const intent = resolveFinnIntent("Aur October ka?", [{ role: "user", content: "How much did I spend on Food this month?" }]);
    expect(intent).toMatchObject({ kind: "get_spending", categories: ["Food"], period: { month: 10 } });
  });

  it("uses complete ledger postings, timezone boundaries and the requested category breakdown", async () => {
    vi.mocked(listCategories).mockResolvedValue([
      { id: "food", name: "Food", kind: "expense", space_id: "space", archived_at: null },
      { id: "transport", name: "Transport", kind: "expense", space_id: "space", archived_at: null },
    ]);
    vi.mocked(postingsInRange).mockResolvedValue({
      kinds: new Map([["food", "expense"], ["transport", "expense"], ["other", "expense"]]),
      postings: [
        { id: "expense", type: "expense", status: "posted", occurredAt: now, entries: [
          { accountId: "food", amount: 10000 }, { accountId: "transport", amount: 4900 }, { accountId: "other", amount: 20000 },
        ] },
        { id: "pending", type: "expense", status: "pending", occurredAt: now, entries: [{ accountId: "food", amount: 10000 }] },
      ],
    });
    const q = "November mein total kitna kharcha hua? Food aur travel ka alag breakdown do. Sirf recorded transactions use karo, kuch add mat karna.";
    const intent = resolveFinnIntent(q);
    expect(await draftForIntent(intent, q, [], ctx)).toBeNull();
    const result = await runFinnTool(intent, ctx, "free", now);
    expect(result?.answer).toMatch(/349\.00[\s\S]*Food: .100\.00[\s\S]*Transport: .49\.00/);
    expect(postingsInRange).toHaveBeenCalledWith(ctx, new Date("2026-10-31T18:30:00Z"), new Date("2026-11-30T18:30:00Z"));
  });

  it("links a category spending answer to the same dates and posted expense categories", async () => {
    const id = "00000000-0000-4000-8000-000000000001";
    vi.mocked(listCategories).mockResolvedValue([{ id, name: "Food", kind: "expense", space_id: "space", archived_at: null }]);
    vi.mocked(postingsInRange).mockResolvedValue({ kinds: new Map(), postings: [] });
    const result = await runFinnTool(resolveFinnIntent("How much did I spend on Food this month?"), ctx, "free", now);
    const visual = result?.visuals?.[0];
    expect(visual?.type === "link" ? visual.href : null).toBe(`/app/transactions?from=2026-11-01&to=2026-11-30&spending=1&cat=${id}`);
  });

  it("routes balances without touching the transactions query", async () => {
    vi.mocked(listAccounts).mockResolvedValue([{ id: "cash", space_id: "space", name: "Cash", type: "cash", currency: "INR", balance: 4739, archived_at: null, is_manual: true }]);
    const result = await runFinnTool(resolveFinnIntent("Mera total balance kitna hai?"), ctx, "free", now);
    expect(result?.answer).toContain("47.39");
    expect(postingsInRange).not.toHaveBeenCalled();
  });

  it("simulates only on the forecast plan and preserves the baseline", async () => {
    vi.mocked(listAccounts).mockResolvedValue([]);
    vi.mocked(forecastBasis).mockResolvedValue({ today: "2026-11-25", startBalance: 10000, accountNames: ["Cash"], events: [], dailySpend: 1000, confidence: "high", basisDays: 60, historyDays: 60 });
    const question = "Agar main roz ka kharcha 20% kam karun 15 din?";
    const intent = resolveFinnIntent(question);
    expect(await draftForIntent(intent, question, [], ctx)).toBeNull();
    expect((await runFinnTool(intent, ctx, "free", now))?.source).toBe("general");
    expect(forecastBasis).not.toHaveBeenCalled();
    const result = await runFinnTool(intent, ctx, "pro", now);
    expect(result?.answer).toMatch(/20\.00[\s\S]*50\.00[\s\S]*2026-12-08/);
  });

  it("carries a Hinglish scenario into a follow-up and changes only the next matching occurrences", async () => {
    vi.mocked(listAccounts).mockResolvedValue([]);
    const events = [
      { date: "2026-11-26", amount: 20000, label: "Salary", scheduleId: "salary", nature: "scheduled" as const },
      { date: "2026-11-27", amount: -15000, label: "Rent", scheduleId: "rent", nature: "scheduled" as const },
      { date: "2026-11-28", amount: 7500, label: "Repayment", scheduleId: "repayment", nature: "scheduled" as const },
      { date: "2026-12-12", amount: 7500, label: "Repayment", scheduleId: "repayment", nature: "scheduled" as const },
    ];
    vi.mocked(forecastBasis).mockResolvedValue({ today: "2026-11-25", startBalance: 10000, accountNames: ["Cash"], events, dailySpend: 0, confidence: "high", basisDays: 60, historyDays: 60 });
    const opening = "Agar salary five days late ho jaye, rent time pe dena hai aur repayment nahi aaya, kis din balance negative hoga?";
    const first = await runFinnTool(resolveFinnIntent(opening), ctx, "pro", now);
    expect(first?.answer).toMatch(/225\.00[\s\S]*300\.00[\s\S]*2026-11-27[\s\S]*50\.00/);
    const question = "Aur rent bhi three din late?";
    const intent = resolveFinnIntent(question, [{ role: "user", content: opening }]);
    expect(await draftForIntent(intent, question, [], ctx)).toBeNull();
    const followUp = await runFinnTool(intent, ctx, "pro", now);
    expect(followUp?.answer).toMatch(/225\.00[\s\S]*300\.00[\s\S]*2026-11-30[\s\S]*Salary moves[\s\S]*Repayment[\s\S]*Rent moves/);
    expect(events.map(({ date }) => date)).toEqual(["2026-11-26", "2026-11-27", "2026-11-28", "2026-12-12"]);

    const unknown = await runFinnTool(resolveFinnIntent("What if I skip Internet?"), ctx, "pro", now);
    expect(unknown).toMatchObject({ source: "general", answer: expect.stringContaining("couldn't find") });
    events.push({ ...events[0], date: "2026-12-03", scheduleId: "other-salary" });
    const ambiguous = await runFinnTool(resolveFinnIntent("What if salary is 5 days late?"), ctx, "pro", now);
    expect(ambiguous).toMatchObject({ source: "general", answer: expect.stringContaining("More than one") });
  });
});
