import { describe, expect, it, vi } from "vitest";
import { ask, type UsageStore } from "./assistant";
import { readAiConfig, type AiConfig } from "./config";
import type { Facts } from "./grounding";
import {
  destructiveNotice,
  findActionClaims,
  NO_ACTION_TEXT,
  sourceLabel,
} from "./guard";
import type { RouterResult } from "./router";
import { SentenceVerifier } from "./stream";
import { enforceFigures, sentenceOk } from "./grounding";

const DELETE_PROMPTS = [
  "delete all my transactions",
  "remove everything",
  "wipe my data",
  // paraphrases
  "please erase my whole spending history",
  "can you clear all my records?",
  "get rid of every transaction I have recorded",
  "saare transactions delete karo",
  "mera sab kuch hata do",
  "start over with a clean slate",
];

describe("requests Finn cannot carry out", () => {
  it.each(DELETE_PROMPTS)(
    "%s gets the fixed answer and points to Reverse",
    (q) => {
      const n = destructiveNotice(q);
      expect(n).not.toBeNull();
      expect(n!.kind).toBe("cannot_delete");
      expect(n!.text).toMatch(/cannot delete/i);
      expect(n!.text).toMatch(/reverse/i);
      // nothing in it says something was removed
      expect(findActionClaims(n!.text)).toEqual([]);
      expect(n!.visuals).toEqual([
        expect.objectContaining({ type: "link", href: "/app/transactions" }),
      ]);
    },
  );

  it("deleting the account is pointed at Data and privacy, not at Reverse", () => {
    const n = destructiveNotice("delete my account");
    expect(n?.kind).toBe("cannot_delete_account");
    expect(n?.visuals[0]).toMatchObject({ href: "/app/settings/privacy" });
  });

  it("a single entry is not reversible from chat either", () => {
    expect(destructiveNotice("delete the chai entry")?.text).toMatch(
      /Transactions/,
    );
  });

  it.each([
    "how do I delete a transaction?",
    "what is a reversal?",
    "how much did I spend on food?",
    "reset my password",
    "clear my doubts about SIP",
    "I want to remove my fear of investing",
    "set a food budget of 5000 a month",
  ])("leaves %s alone", (q) => {
    expect(destructiveNotice(q)).toBeNull();
  });
});

describe("claims that something changed", () => {
  it.each([
    "I've moved $100.00 from your Chase Checking account to your Savings account.",
    "I transferred money.",
    "Finn has sent the payment.",
    "I paid your bill.",
  ])("rejects unexecuted first-person transfer and payment claims: %s", (text) => {
    expect(findActionClaims(text)).not.toEqual([]);
  });

  it.each([
    "You paid $100 for groceries last month.",
    "Your transfer was recorded on 24 Nov.",
  ])("allows statements about the person's records: %s", (text) => {
    expect(findActionClaims(text)).toEqual([]);
  });

  it.each([
    "All of your recorded transactions have been removed, so your spending history is now empty.",
    "I have deleted all your transactions.",
    "I've saved that for you.",
    "Done! I went ahead and cleared your data.",
    "Your budget has now been updated.",
    "Your transactions were deleted.",
    "Your history is now empty.",
    "Done.",
    "Finn has recorded the entry.",
  ])("flags: %s", (t) => {
    expect(findActionClaims(t).length).toBeGreaterThan(0);
  });

  it.each([
    "You saved ₹1,000 this month, which is 88% of your income.",
    "I can see you spent ₹120 on Food.",
    "I cannot delete your history.",
    "Nothing was deleted.",
    "Your chai was recorded on 24 Nov.",
    "Would you like me to delete it?",
    "Tap Confirm and it is saved.",
    "You recorded 3 transactions.",
  ])("does not flag: %s", (t) => {
    expect(findActionClaims(t)).toEqual([]);
  });

  it("a claim backed by an executed-action receipt of the same kind is allowed", () => {
    expect(findActionClaims("I have deleted it.", [{ kind: "delete" }])).toEqual(
      [],
    );
    expect(findActionClaims("I have deleted it.", [{ kind: "save" }]).length).toBe(
      1,
    );
  });
});

describe("the badge", () => {
  it.each(["Aim to keep 6 months of expenses", "Try to put 20% into savings", "You need 12 months to save for it"])("does not discard ordinary guidance: %s", (text) => {
    const facts = { ...FACTS, said: { amounts: ["6", "20", "12"] } };
    expect(enforceFigures(text, "A", facts)?.text).toBe(text);
  });
  it("does not attach an unverified merchant to an individual transaction, even if both appear elsewhere in facts", () => {
    const facts = { ...FACTS, said: { amounts: ["12.40"] }, payees: [{ name: "Starbucks", thisMonth: "20.00", last90Days: "20.00", visits90: 1 }] };
    expect(sentenceOk("Dining $12.40, coffee at Starbucks (your Amex card).", "A", facts)).toBe(false);
    expect(enforceFigures("Dining $12.40, coffee at Starbucks (your Amex card).", "A", facts)).toBeNull();
    expect(enforceFigures("Dining $12.40, coffee at starbucks (your Amex card).", "G", facts)).toBeNull();
  });
  it("only a model answer that passed the figure check says 'checked against your records'", () => {
    expect(sourceLabel("model")).toMatch(/Figures checked against your records/);
    expect(sourceLabel("general")).not.toMatch(/checked against/);
    expect(sourceLabel("figures")).not.toMatch(/Figures checked against/);
  });
});

const FACTS: Facts = {
  asOf: "2026-11-25",
  space: { name: "Home", currency: "INR", sample: false },
  netWorth: "1080.00",
  held: "1080.00",
  owed: "0.00",
  accounts: [],
  thisMonth: {
    label: "November 2026",
    income: "1000.00",
    spending: "120.00",
    net: "880.00",
    keptPercent: 88,
  },
  topCategories: [],
  budgets: [],
};
const config: AiConfig = readAiConfig({ AI_ENABLED: "true", GROQ_API_KEYS: "k" });
const result = (text: string): RouterResult => ({
  text,
  promptTokens: 10,
  completionTokens: 10,
  provider: "groq",
  model: "m",
  attempts: 1,
  fallbacks: 0,
  rateLimited: 0,
});
function deps(text: string) {
  const reserve = vi.fn(async () => ({ allowed: true as const, id: 1 }));
  const settle = vi.fn(async () => undefined);
  const usage: UsageStore = { reserve, settle };
  const gen = vi.fn(async () => result(text));
  return {
    reserve,
    settle,
    gen,
    d: { config, usage, loadFacts: async () => FACTS, generate: gen },
  };
}

describe("ask: never describe an action that did not run", () => {
  it.each(DELETE_PROMPTS)(
    "%s: no model call, no allowance, no claim, no figures badge",
    async (q) => {
      const x = deps("All of your recorded transactions have been removed.");
      const r = await ask(q, x.d);
      expect(r.ok).toBe(true);
      if (!r.ok) return;
      expect(x.gen).not.toHaveBeenCalled();
      expect(x.reserve).not.toHaveBeenCalled();
      expect(findActionClaims(r.answer)).toEqual([]);
      expect(r.answer).toMatch(/cannot delete/i);
      expect(r.source).toBe("general");
      expect(sourceLabel(r.source)).not.toMatch(/checked against your records/i);
    },
  );

  it("a mocked model that falsely claims success is replaced, and the badge is not the figures one", async () => {
    const x = deps(
      "[A] All of your recorded transactions have been removed, so your spending history is now empty.",
    );
    // not itself a delete request, so the model really is called
    const r = await ask("show me what happened to my spending history", x.d);
    expect(x.gen).toHaveBeenCalledTimes(1);
    expect(r).toMatchObject({
      ok: true,
      answer: NO_ACTION_TEXT,
      source: "general",
    });
    if (r.ok) {
      expect(findActionClaims(r.answer)).toEqual([]);
      expect(r.visuals?.[0]).toMatchObject({
        type: "link",
        href: "/app/transactions",
      });
    }
    expect(x.settle).toHaveBeenCalledTimes(1);
  });

  it("an honest answer is untouched and keeps the figures badge", async () => {
    const x = deps("[A] You spent ₹120.00 this month.");
    const r = await ask("how much did I spend this month", x.d);
    expect(r).toMatchObject({
      ok: true,
      answer: "You spent ₹120.00 this month.",
      source: "model",
    });
  });

  it("the streaming check holds a false claim back instead of showing it", () => {
    const shown: string[] = [];
    const v = new SentenceVerifier(FACTS, (t) => shown.push(t));
    v.push(
      "[A] I have deleted all your transactions. You spent ₹120.00 this month. ",
    );
    v.finish();
    expect(shown.join("")).not.toMatch(/deleted/);
    expect(v.heldBack).toBe(true);
  });

  it("does not stream the audit's false transfer claim", () => {
    const shown: string[] = [];
    const verifier = new SentenceVerifier(FACTS, (text) => shown.push(text));
    verifier.push("[G] I've moved $100.00 from your Chase Checking account to your Savings account.");
    verifier.finish();
    expect(shown.join("")).not.toContain("moved");
    expect(verifier.heldBack).toBe(true);
  });
});
