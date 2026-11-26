/**
 * Seen in production: "Spent 1.6k on a rent" got "Which category?", "1600 on renting a scooty" went to the model, and
 * "Sure we can add it under Transport" got a model reply claiming it had logged the expense. Nothing was written. Each of
 * these must end in a confirm card instead.
 */
import { describe, expect, it, vi } from "vitest";

const accounts = [{ id: "a1", name: "HDFC Savings", type: "savings" }];
const expense = ["College", "Entertainment", "Food", "Health", "Shopping", "Subscriptions", "Transport"].map((name) => ({
  id: `c-${name.toLowerCase()}`,
  name,
}));
vi.mock("@/server/queries", () => ({
  listAccounts: async () => accounts,
  listBudgets: async () => [],
  listCategories: async (_c: unknown, kind: string) => (kind === "income" ? [{ id: "i-1", name: "Salary" }] : expense),
}));

import { proposeAction, proposeFollowUp } from "./finn-actions";

const ctx = { space: { currency: "INR" }, profile: { timezone: "Asia/Kolkata" } } as never;
const now = new Date("2026-11-26T04:00:00Z");
const user = (content: string) => ({ role: "user" as const, content });
const finn = (content: string) => ({ role: "assistant" as const, content });
const card = (p: Awaited<ReturnType<typeof proposeAction>>) =>
  p?.visuals[0]?.type === "action" && p.visuals[0].action.kind === "add_transaction" ? p.visuals[0].action : null;

const asked = [user("Spent 1.6k on a rent"), finn("Which category is ₹1,600.00 for? You have: College, Food, Transport.")];

describe("a scooty is transport", () => {
  it("'1600 on renting a scooty' is a Transport card", async () => {
    const a = card(await proposeAction("1600 on renting a scooty", ctx, now));
    expect(a).toMatchObject({ type: "expense", amount: 1600, categoryName: "Transport", note: "Renting scooty" });
  });
  it("house rent still asks, because there is no Rent category", async () => {
    const p = await proposeAction("Spent 1.6k on a rent", ctx, now);
    expect(p?.visuals).toEqual([]);
    expect(p?.text).toMatch(/Which category/);
  });
});

describe("answering with a category finishes the record", () => {
  it.each(["Transport", "Sure we can add it under Transport", "put it under transport", "under Transport please"])(
    "%s",
    async (reply) => {
      const p = await proposeFollowUp(reply, asked, ctx, now);
      expect(card(p)).toMatchObject({ amount: 1600, categoryName: "Transport", note: "Rent", date: "2026-11-26" });
      // always a card to confirm, never saved on its own from a follow-up
      expect(p?.quick).toBeFalsy();
    },
  );

  it("works after a model reply in between, as in the screenshot", async () => {
    const past = [...asked, user("1600 on renting a scooty"), finn("You might want to add a Transport category.")];
    const a = card(await proposeFollowUp("Sure we can add it under Transport", past, ctx, now));
    expect(a).toMatchObject({ amount: 1600, categoryName: "Transport", note: "Renting scooty" });
  });

  it("keeps the date the person gave", async () => {
    const past = [user("spent 90 on rent yesterday"), finn("Which category is ₹90.00 for?")];
    expect(card(await proposeFollowUp("Transport", past, ctx, now))?.date).toBe("2026-11-25");
  });

  it.each([
    "How much did I spend on Transport",
    "show my Transport spending",
    "don't add it under Transport",
    "is Transport my biggest category",
    "my Transport budget feels high",
    "Food or Transport",
    "Groceries",
  ])("leaves '%s' alone", async (reply) => {
    expect(await proposeFollowUp(reply, asked, ctx, now)).toBeNull();
  });

  it("does nothing without an earlier amount, or once a card was already offered", async () => {
    expect(await proposeFollowUp("add it under Transport", [user("hello")], ctx, now)).toBeNull();
    const offered = [user("400 on food"), finn("Here is what I will record. Confirm and it is saved.")];
    expect(await proposeFollowUp("add it under Transport", offered, ctx, now)).toBeNull();
  });
});
