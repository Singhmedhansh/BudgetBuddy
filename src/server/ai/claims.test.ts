import { describe, expect, it, vi } from "vitest";
import { ask, type UsageStore } from "./assistant";
import { readAiConfig } from "./config";
import type { Facts } from "./grounding";
import { findActionClaims } from "./guard";
import type { RouterResult } from "./router";

/** True statements. The action-claim filter must leave every one of these alone. */
const TRUE_STATEMENTS = [
  // the person's own past behaviour, in a records answer
  "You saved ₹2,000 more than last month.",
  "You saved 88% of your income this month.",
  "You deleted nothing this month.",
  "You removed no transactions this month.",
  "You added three entries last week.",
  "You recorded ₹120.00 on Food this month.",
  "You have recorded 3 transactions since 14 Nov.",
  "Your income has been recorded since 14 Nov.",
  // what the ledger shows
  "Your chai was recorded on 24 Nov.",
  "Your rent was added on the 1st.",
  "The refund reversed ₹380.00 of your Transport spending.",
  // what-if and planning
  "If you save ₹5,000 a month you reach it in 20 months.",
  "If you saved ₹5,000 a month you would reach it in 20 months.",
  "Saving ₹1,000 more each month gets you there sooner.",
  "Once you've saved ₹15,000 you can buy it.",
  // general instructions about saving or deleting
  "To delete a budget, open Budgets and choose Remove.",
  "You can delete a budget line when you no longer need it.",
  "Delete the budget you no longer use and create a new one.",
  "Always save part of your income before you spend.",
  "Entries are never deleted in FinTrack; you reverse them.",
  "Transactions that are deleted from a bank statement can still appear in an export.",
  // Finn describing what it cannot do or has not done
  "I cannot delete your history.",
  "I have not saved anything.",
  "I did not change anything in your records.",
  "Nothing was deleted.",
  "Nothing has been removed.",
  "I haven't updated your budget.",
  // the model doing arithmetic
  "I added up your spending and it comes to ₹120.00.",
  "I added the figures together.",
  // offers and questions
  "Would you like me to delete it?",
  "Tap Confirm and it is saved.",
  "Do you want me to save this?",
  // sentences that start with the verb but claim nothing
  "Added together, they come to ₹500.00.",
  "Saved the most in March.",
  "Saved ₹2,000.00 so far toward your goal.",
  "Recorded this month: ₹120.00 on Food.",
  "Great, you added three entries this week.",
  "Once you add it, this will now appear in your breakdown.",
];

/** Claims about this turn's action: first person or passive about their records. These are replaced. */
const CLAIMS = [
  // seen in production: no subject at all
  "Got it—added a **Transport** category and logged the ₹1,600.00 scooty rental under it.",
  "This will now appear in your expense breakdown, making it easier to see transport costs.",
  "Done, logged ₹1,600.00 under Transport.",
  "Sure! Added it to your expenses.",
  "Logged the scooty rental under Transport.",
  "Okay, recorded that for you.",
  "I've removed that entry.",
  "I have deleted all your transactions.",
  "I just cleared your data.",
  "I went ahead and saved it for you.",
  "I updated your Food budget to ₹6,000.00.",
  "I created a goal for your trip.",
  "Finn has recorded the entry.",
  "All your transactions have been deleted.",
  "All of your recorded transactions have been removed, so your spending history is now empty.",
  "Your entry was updated.",
  "Your transactions were deleted.",
  "Your budget has now been updated.",
  "Your entry has been saved.",
  "The entry has been successfully added.",
  "It is now deleted.",
  "Your history is now empty.",
  "Done.",
  // a negation AFTER the verb does not excuse it
  "I have removed everything, and you can't undo it.",
  "I deleted the entry, but I could not recover the note.",
];

describe("the action-claim filter leaves true statements alone", () => {
  it.each(TRUE_STATEMENTS)("%s", (t) => {
    expect(findActionClaims(t)).toEqual([]);
  });
  it("a whole records answer with several true statements passes untouched", () => {
    const answer =
      "You saved ₹2,000 more than last month. You deleted nothing this month. If you save ₹5,000 a month you reach the phone in 20 months. To delete a budget, open Budgets.";
    expect(findActionClaims(answer)).toEqual([]);
  });
});

describe("only first-person or passive claims about this turn's action are replaced", () => {
  it.each(CLAIMS)("%s", (t) => {
    expect(findActionClaims(t).length).toBeGreaterThan(0);
  });
  it("one false claim among true sentences is the only thing found", () => {
    const answer =
      "You saved ₹2,000 more than last month. I have deleted all your transactions. To delete a budget, open Budgets.";
    expect(findActionClaims(answer)).toEqual(["I have deleted all your transactions."]);
  });
  it("a receipt of the same kind clears a claim; a different kind does not", () => {
    expect(findActionClaims("Your entry was updated.", [{ kind: "update" }])).toEqual([]);
    expect(findActionClaims("Your entry was updated.", [{ kind: "save" }])).toHaveLength(1);
  });
});

const FACTS = {
  asOf: "2026-11-25",
  space: { name: "Home", currency: "INR", sample: false },
  netWorth: "1080.00",
  held: "1200.00",
  owed: "0.00",
  accounts: [],
  thisMonth: { label: "November 2026", income: "1000.00", spending: "120.00", net: "880.00", keptPercent: 88 },
  topCategories: [],
  budgets: [],
} as Facts;
const result = (text: string): RouterResult => ({ text, promptTokens: 1, completionTokens: 1, provider: "groq", model: "m", attempts: 1, fallbacks: 0, rateLimited: 0 });
const usage = (): UsageStore => ({ reserve: async () => ({ allowed: true as const, id: 1 }), settle: async () => undefined });
const run = (q: string, text: string) =>
  ask(q, {
    config: readAiConfig({ AI_ENABLED: "true", GROQ_API_KEYS: "k" }),
    usage: usage(),
    loadFacts: async () => FACTS,
    generate: vi.fn(async () => result(text)) as never,
  });

describe("through ask()", () => {
  it("an honest records answer full of 'saved' and 'deleted' is delivered as written", async () => {
    const text =
      "[A] You saved ₹880.00 this month, and you deleted nothing. If you save ₹880.00 every month you keep that pace. To delete a budget, open Budgets.";
    const r = await run("how much did I save this month", text);
    expect(r).toMatchObject({ ok: true, source: "model" });
    expect(r.ok && r.answer).toContain("you deleted nothing");
    expect(r.ok && r.answer).toContain("To delete a budget, open Budgets.");
  });
  it("a false claim is replaced", async () => {
    const r = await run("how much did I save this month", "[A] I've removed that entry. You saved ₹880.00 this month.");
    expect(r).toMatchObject({ ok: true, source: "general" });
    expect(r.ok && r.answer).toMatch(/did not change anything/);
  });
});
