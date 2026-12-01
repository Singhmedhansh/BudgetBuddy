import { describe, expect, it, vi } from "vitest";

const queries = {
  accounts: [{ id: "a1", name: "Bank", type: "savings" }] as unknown[],
  budgets: [] as unknown[],
  expense: [
    { id: "c-food", name: "Food" },
    { id: "c-transport", name: "Transport" },
    { id: "c-groc", name: "Groceries" },
  ] as unknown[],
  income: [{ id: "c-sal", name: "Salary" }] as unknown[],
};
vi.mock("@/server/queries", () => ({
  listAccounts: async () => queries.accounts,
  listBudgets: async () => queries.budgets,
  listCategories: async (_c: unknown, kind: string) =>
    kind === "income" ? queries.income : queries.expense,
}));

import { markSavedCards, type StoredTurn } from "./chats";
import { noteFrom, proposeAction } from "./finn-actions";
import type { Visual } from "./visuals";

const NOW = new Date("2026-11-25T08:00:00Z");
const ctx = {
  space: { currency: "INR" },
  profile: { timezone: "Asia/Kolkata" },
} as unknown as Parameters<typeof proposeAction>[1];

describe("noteFrom: the person's own words for an entry", () => {
  it.each([
    ["Add 120 for chai", null, "Chai"],
    ["80 for auto", null, "Auto"],
    ["chai 20", null, "Chai"],
    ["400 on food", null, "Food"],
    ["spent 250 on groceries at DMart", "DMart", "Groceries"],
    ["Swiggy 340", "Swiggy", null],
    ["paid 15k rent", null, "Rent"],
    ["400 pe khana kharcha", null, "Khana"],
    ["auto 80", null, "Auto"],
    ["₹1,200 cab to airport", null, "Cab airport"],
    ["500", null, null],
  ])("%s", (text, merchant, expected) => {
    expect(noteFrom(text, merchant)).toBe(expected);
  });
  it("a long sentence is not turned into a description", () => {
    expect(
      noteFrom("200 for the thing we bought last week when we went out to that place near the station"),
    ).toBeNull();
  });
});

describe("Add 120 for chai and 80 for auto yesterday", () => {
  it("keeps a funding account out of the payee and note", async () => {
    const p = await proposeAction("paid 320 for lunch from Bank", ctx, NOW);
    expect(p?.visuals[0]).toMatchObject({ action: { accountId: "a1", merchant: null, note: "Lunch" } });
  });

  it("drafts two entries that keep the words chai and auto, with the right categories and date", async () => {
    const p = await proposeAction("Add 120 for chai and 80 for auto yesterday", ctx, NOW);
    expect(p).not.toBeNull();
    const cards = p!.visuals.map((v) => (v as { action: Record<string, unknown> }).action);
    expect(cards).toHaveLength(2);
    expect(cards[0]).toMatchObject({ amount: 120, note: "Chai", categoryName: "Food", date: "2026-11-24" });
    expect(cards[1]).toMatchObject({ amount: 80, note: "Auto", categoryName: "Transport", date: "2026-11-24" });
    expect(p!.text).toMatch(/2 entries/);
  });
});

describe("a reopened chat shows cards that were already saved as saved", () => {
  const K1 = "11111111-1111-4111-8111-111111111111";
  const K2 = "22222222-2222-4222-8222-222222222222";
  const card = (clientKey: string): Visual => ({
    type: "action",
    action: {
      kind: "add_transaction",
      type: "expense",
      amount: 120,
      amountDisplay: "₹120.00",
      accountId: "a1",
      accountName: "Bank",
      categoryId: "c-food",
      categoryName: "Food",
      date: "2026-11-24",
      merchant: null,
      clientKey,
    },
  });
  const dbWith = (rows: { id: string; external_id: string }[], seen: { ids?: string[] } = {}) =>
    ({
      from: (table: string) => {
        expect(table).toBe("transactions");
        return {
          select: () => ({
            in: async (_col: string, ids: string[]) => {
              seen.ids = ids;
              return { data: rows };
            },
          }),
        };
      },
    }) as never;

  it("marks the saved card with its entry and leaves the unsaved one alone", async () => {
    const turns: StoredTurn[] = [{ role: "assistant", content: "x", visuals: [card(K1), card(K2)] }];
    const seen: { ids?: string[] } = {};
    await markSavedCards(dbWith([{ id: "txn-9", external_id: `finn:${K1}` }], seen), turns);
    const [a, b] = turns[0].visuals!.map((v) => (v as { action: { savedId?: string } }).action);
    expect(a.savedId).toBe("txn-9");
    expect(b.savedId).toBeUndefined();
    expect(seen.ids).toEqual(expect.arrayContaining([`finn:${K1}`, `ui:${K1}`]));
  });

  it("does nothing, and asks nothing, when there are no cards", async () => {
    const db = { from: vi.fn() } as never;
    await markSavedCards(db, [{ role: "assistant", content: "hi" }]);
    expect((db as { from: ReturnType<typeof vi.fn> }).from).not.toHaveBeenCalled();
  });

  it("a database error leaves the cards as they were", async () => {
    const turns: StoredTurn[] = [{ role: "assistant", content: "x", visuals: [card(K1)] }];
    const db = {
      from: () => ({
        select: () => ({
          in: async () => {
            throw new Error("down");
          },
        }),
      }),
    } as never;
    await expect(markSavedCards(db, turns)).resolves.toBeUndefined();
    expect((turns[0].visuals![0] as { action: { savedId?: string } }).action.savedId).toBeUndefined();
  });
});
