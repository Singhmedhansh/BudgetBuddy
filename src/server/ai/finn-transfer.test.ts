/** Which messages are a transfer, which are a card repayment, and which are ordinary spending. */
import { beforeEach, describe, expect, it, vi } from "vitest";

const queries = { accounts: [] as unknown[] };
vi.mock("@/server/queries", () => ({
  listAccounts: async () => queries.accounts,
  listBudgets: async () => [],
  listCategories: async (_c: unknown, kind: string) => (kind === "income" ? [{ id: "inc", name: "Salary" }] : [{ id: "cat", name: "Food" }]),
}));

import { looksLikeAction, proposeAction } from "./finn-actions";

const bank = { id: "bank", name: "HDFC Savings", type: "savings", isDefault: true };
const other = { id: "sbi", name: "SBI Savings", type: "savings" };
const icici = { id: "icici", name: "ICICI Credit Card", type: "credit_card" };
const axis = { id: "axis", name: "Axis Credit Card", type: "credit_card" };
const ctx = { space: { id: "s", currency: "INR" }, profile: { timezone: "Asia/Kolkata" } } as never;
const propose = async (q: string) => {
  const p = await proposeAction(q, ctx);
  const action = (p?.visuals[0] as { action?: Record<string, unknown> } | undefined)?.action;
  return { text: p?.text ?? "", action };
};

beforeEach(() => {
  queries.accounts = [bank, other, icici];
});

describe("card repayment", () => {
  it.each([
    "paid 5000 ICICI card bill from HDFC Savings",
    "paid my credit card bill 5000 from HDFC",
    "paid 5000 to my card from HDFC",
    "paid 5000 to ICICI Credit Card from HDFC",
    "paid 5000 credit card bill from HDFC",
    "credit card bill 5000 paid from HDFC",
    "HDFC se card ka bill 5000 bhara",
  ])("is a transfer to the card: %s", async (q) => {
    expect(looksLikeAction(q)).toBe(true);
    expect((await propose(q)).action).toMatchObject({ kind: "transfer", amount: 5000, fromAccountId: "bank", toAccountId: "icici" });
  });

  it.each(["paid HDFC credit card bill 5000", "paid 5000 credit card bill"])("asks rather than guessing: %s", async (q) => {
    queries.accounts = [bank, other, { ...icici, name: "HDFC Credit Card" }];
    const r = await propose(q);
    expect(r.action).toBeUndefined();
    expect(r.text).toMatch(/which account did you pay from/i);
  });

  it("asks which card when there are several, and uses the one that is named", async () => {
    queries.accounts = [bank, icici, axis];
    const r = await propose("paid my credit card bill 5000 from HDFC");
    expect(r.action).toBeUndefined();
    expect(r.text).toContain("Axis Credit Card");
    expect((await propose("paid 5000 Axis card bill from HDFC")).action).toMatchObject({ toAccountId: "axis" });
  });

  it("does not use a different card from the one named", async () => {
    const r = await propose("paid 5000 Axis card bill from HDFC");
    expect(r.action).toBeUndefined();
    expect(r.text).toMatch(/which card/i);
  });
});

describe("ordinary spending stays spending", () => {
  it.each([
    "paid 500 for lunch with my credit card",
    "spent 1200 on groceries, paid by card",
    "paid 450 using card",
    "paid 999 for netflix on my credit card",
    "paid 200 card fee",
    "paid 1500 for movie tickets via credit card",
    "paid 300 for a gift card",
    "paid 800 phone bill with my credit card",
    "sent 500 to mom",
    "send 500 from HDFC to mom",
  ])("is not a transfer: %s", async (q) => {
    const r = await propose(q);
    expect(r.action?.kind).not.toBe("transfer");
    expect(r.text).not.toMatch(/two different accounts|which card|pay from/i);
  });

  it.each(["I need to pay my card bill 5000", "how much is my card bill"])("does not draft anything for a plan or question: %s", async (q) => {
    expect((await propose(q)).action).toBeUndefined();
  });
});
