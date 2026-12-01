import { createClient } from "@supabase/supabase-js";
import { expect, it, vi } from "vitest";
import { listBudgets } from "./queries";

vi.mock("./context", () => ({ requireSpace: vi.fn() }));

it("calculates rollover across a local month boundary without carrying default overspend", async () => {
  vi.useFakeTimers();
  try {
    vi.setSystemTime(new Date("2026-11-30T19:00:00Z"));
    const budgets = [
      { id: "carry", rollover: true, starts_on: "2026-11-01" },
      { id: "off", rollover: false, starts_on: "2026-11-01" },
      { id: "new", rollover: true, starts_on: "2026-12-01" },
    ].map((budget) => ({ ...budget, name: budget.id, warn_at: 80, carry_overspend: false }));
    const allocations = budgets.flatMap((budget) => ["food", "travel"].map((category) => ({
      budget_id: budget.id, category_id: category, amount: 10_000,
    })));
    const entries = [
      { category_id: "food", amount: 7_000, transactions: { occurred_at: "2026-11-30T18:29:59Z" } },
      { category_id: "travel", amount: 12_000, transactions: { occurred_at: "2026-11-30T18:29:59Z" } },
      { category_id: "food", amount: 2_000, transactions: { occurred_at: "2026-11-30T18:30:00Z" } },
    ];
    const tables = {
      budgets,
      budget_allocations: allocations,
      categories: [{ id: "food", name: "Food", kind: "expense" }, { id: "travel", name: "Travel", kind: "expense" }],
      ledger_entries: entries,
    };
    const supabase = createClient("http://localhost:54321", "test-key", {
      db: { schema: "budgetbuddy" },
      auth: { persistSession: false, autoRefreshToken: false },
      global: { fetch: async (input) => {
        const url = new URL(String(input));
        const table = url.pathname.split("/").at(-1) as keyof typeof tables;
        if (table === "ledger_entries") {
          expect(url.searchParams.getAll("transactions.occurred_at")).toEqual([
            "gte.2026-10-31T18:30:00.000Z", "lt.2026-12-31T18:30:00.000Z",
          ]);
        }
        return Response.json(tables[table]);
      } },
    });
    const ctx = { supabase, space: { id: "space" }, profile: { timezone: "Asia/Kolkata" } } as Parameters<typeof listBudgets>[0];
    const result = await listBudgets(ctx);
    expect(result.map((budget) => budget.lines.map((line) => [line.carried, line.status.actual]))).toEqual([
      [[3_000, 2_000], [0, 0]],
      [[0, 2_000], [0, 0]],
      [[0, 2_000], [0, 0]],
    ]);
  } finally {
    vi.useRealTimers();
  }
});
