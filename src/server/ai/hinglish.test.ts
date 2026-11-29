import { describe, expect, it, vi } from "vitest";

const queries = {
  accounts: [{ id: "a1", name: "Bank", type: "savings" }] as unknown[],
  budgets: [] as unknown[],
  expense: [
    { id: "c-food", name: "Food" },
    { id: "c-transport", name: "Transport" },
    { id: "c-groc", name: "Groceries" },
    { id: "c-rent", name: "Rent" },
    { id: "c-health", name: "Health" },
  ] as unknown[],
  income: [{ id: "c-sal", name: "Salary" }] as unknown[],
};
vi.mock("@/server/queries", () => ({
  listAccounts: async () => queries.accounts,
  listBudgets: async () => queries.budgets,
  listCategories: async (_c: unknown, kind: string) =>
    kind === "income" ? queries.income : queries.expense,
}));

import { ask, type UsageStore } from "./assistant";
import { readAiConfig } from "./config";
import { proposeAction } from "./finn-actions";
import type { Facts } from "./grounding";
import { parseQuickLog } from "./quick-log";
import type { RouterResult } from "./router";
import { isGeneralQuestion } from "./scope";

// "Now" is 25 Nov 2026 in the person's timezone.
const NOW = new Date("2026-11-25T08:00:00Z");
const TODAY = { year: 2026, month: 11, day: 25 };
const ctx = {
  space: { currency: "INR" },
  profile: { timezone: "Asia/Kolkata" },
} as unknown as Parameters<typeof proposeAction>[1];

/** Questions about the person's own money, in Hinglish and Hindi. Each must be answered from their records. */
const RECORDS_QUESTIONS = [
  "kitne paise bache hain is mahine?",
  "is mahine maine kitna kharch kiya?",
  "mera balance kitna hai?",
  "pichle mahine kitna kharcha hua tha?",
  "mujhe is mahine kitni bachat hui?",
  "mere bills kab due hain?",
  "kya main 15000 ka phone kharid sakta hoon?",
  "food pe kitna kharch hua is mahine?",
  "mera budget kitna bacha hai?",
  "hamara kiraya kab dena hai?",
  "meri tankhwah kab aayi thi?",
  "mere kitne paise bache?",
  "मेरे कितने पैसे बचे हैं?",
  "इस महीने मैंने कितना खर्च किया?",
  "aaj kitna kharch hua",
];

/** Money questions that need nothing from their records. These stay general. */
const GENERAL_QUESTIONS = [
  "SIP kya hai?",
  "EMI kaise calculate karte hain?",
  "inflation kya hota hai?",
  "PPF ke fayde kya hain?",
  "credit score kaise badhta hai?",
  "what is a mutual fund?",
];

describe("Hinglish and Hindi: records question or general guidance", () => {
  it.each(RECORDS_QUESTIONS)("%s is about their records", (q) => {
    expect(isGeneralQuestion(q)).toBe(false);
  });
  it.each(GENERAL_QUESTIONS)("%s stays general", (q) => {
    expect(isGeneralQuestion(q)).toBe(true);
  });
  it("a Hinglish follow-up keeps the chat personal", () => {
    expect(isGeneralQuestion("aur pichle mahine?", "kitne paise bache hain is mahine?")).toBe(false);
  });
});

const FACTS = {
  asOf: "2026-11-25",
  space: { name: "Home", currency: "INR", sample: false },
  netWorth: "1080.00",
  held: "1080.00",
  owed: "0.00",
  accounts: [],
  thisMonth: { label: "November 2026", income: "1000.00", spending: "120.00", net: "880.00", keptPercent: 88 },
  topCategories: [],
  budgets: [],
} as Facts;
const result = (text: string): RouterResult => ({
  text,
  promptTokens: 1,
  completionTokens: 1,
  provider: "groq",
  model: "m",
  attempts: 1,
  fallbacks: 0,
  rateLimited: 0,
});
function run(q: string, facts = FACTS) {
  const usage: UsageStore = {
    reserve: async () => ({ allowed: true as const, id: 1 }),
    settle: async () => undefined,
  };
  const loadFacts = vi.fn(async () => facts);
  const seen: { system: string }[] = [];
  const generate = vi.fn(async (_c: unknown, req: { system: string }) => {
    seen.push(req);
    return result("[A] Aapke paas ₹1,080.00 hain.");
  });
  const done = ask(q, {
    config: readAiConfig({ AI_ENABLED: "true", GROQ_API_KEYS: "k" }),
    usage,
    loadFacts,
    region: { country: "IN", currency: "INR" },
    generate: generate as never,
  });
  return { done, loadFacts, seen };
}

describe("ask: the routing reaches the model with the right prompt", () => {
  it("answers the production hypothetical without proposing a record, loading facts, or calling a model", async () => {
    const question = "Pure hypothetical QA example, mere records mat dekho: \u20b910,000 se start, \u20b91,200 rent, \u20b9199 subscription, \u20b9650 travel, aur \u20b92,500 salary received. End balance aur total kharcha batao, simple Hinglish mein. Kuch save mat karo.";
    expect(await proposeAction(question, ctx, NOW)).toBeNull();
    const x = run(question);
    expect(await x.done).toMatchObject({ ok: true, source: "general", answer: expect.stringMatching(/2,049\.00.*10,451\.00/) });
    expect(x.loadFacts).not.toHaveBeenCalled();
    expect(x.seen).toHaveLength(0);
  });

  it("answers the current-month production spending prompt without a provider", async () => {
    const x = run("November mein total kitna kharcha hua? Food aur travel ka alag breakdown do. Sirf recorded transactions use karo, kuch add mat karna.");
    expect(await x.done).toMatchObject({ ok: true, source: "figures", answer: expect.stringContaining("120.00") });
    expect(x.seen).toHaveLength(0);
  });

  it("totals the listed accounts and current-month income without a provider", async () => {
    const x = run("Upar jo accounts ke balances bataye, unka total kitna hai? Aur November mein kitni income aayi? Hinglish mein jawab do.", {
      ...FACTS,
      accounts: [
        { name: "Savings", type: "Savings", balance: "-519.86" },
        { name: "Wallet", type: "Wallet", balance: "117.25" },
        { name: "Cash", type: "Cash", balance: "1000.00" },
      ],
    });
    expect(await x.done).toMatchObject({ ok: true, source: "figures", answer: expect.stringMatching(/597\.39.*1,000\.00/) });
    expect(x.seen).toHaveLength(0);
  });
  it("keeps credit card and loan debts out of the account total", async () => {
    const x = run("Upar jo accounts ke balances bataye, unka total kitna hai? Aur November mein kitni income aayi?", { ...FACTS, accounts: [{ name: "Bank", type: "savings", balance: "1000.00" }, { name: "Card", type: "credit_card", balance: "500.00" }, { name: "Loan", type: "other_liability", balance: "300.00" }] });
    expect(await x.done).toMatchObject({ answer: expect.stringMatching(/total .*1,000\.00 hai/) });
  });
  it("answers the fixed monthly rent reduction without a target card", async () => {
    const x = run("If I cut my rent by 3000 a month how much more would I save in a year?", { ...FACTS, monthlyNet: { amount: "1000.00", months: 3 } });
    const answer = await x.done;
    expect(answer).toMatchObject({ ok: true, answer: expect.stringContaining("36,000.00"), visuals: [] });
    expect(x.seen).toHaveLength(0);
  });
  it("kitne paise bache hain is mahine? loads the records and uses the records prompt, in the person's language", async () => {
    const x = run("kitne paise bache hain is mahine?");
    const r = await x.done;
    expect(x.loadFacts).toHaveBeenCalledTimes(1);
    expect(x.seen[0].system).toContain("FACTS (JSON)");
    expect(x.seen[0].system).toMatch(/Hinglish/);
    expect(r).toMatchObject({ ok: true, source: "model" }); // [A]: from records, not "General guidance"
  });
  it("a general Hinglish question loads nothing of theirs", async () => {
    const x = run("SIP kya hai?");
    await x.done;
    expect(x.loadFacts).not.toHaveBeenCalled();
    expect(x.seen[0].system).not.toContain("FACTS (JSON)");
    expect(x.seen[0].system).toMatch(/Hinglish/);
  });
});

describe("Hinglish logging: parse", () => {
  const cases: {
    say: string;
    items: { amount: number; type?: "expense" | "income" }[];
    date?: string;
  }[] = [
    { say: "400 pe khana", items: [{ amount: 400 }] },
    { say: "400 pe khana kharcha", items: [{ amount: 400 }] },
    { say: "chai 20", items: [{ amount: 20 }] },
    { say: "auto 80 kal", items: [{ amount: 80 }], date: "2026-11-24" },
    { say: "chai 20 aur auto 80", items: [{ amount: 20 }, { amount: 80 }] },
    { say: "kal 200 ka petrol bhara", items: [{ amount: 200 }], date: "2026-11-24" },
    { say: "aaj 50 ki chai pi", items: [{ amount: 50 }], date: "2026-11-25" },
    { say: "parso 150 ka khana khaya", items: [{ amount: 150 }], date: "2026-11-23" },
    { say: "salary 50000 mili", items: [{ amount: 50000, type: "income" }] },
    { say: "300 kharch kiye sabzi pe", items: [{ amount: 300 }] },
    { say: "rickshaw 40, chai 15 kal", items: [{ amount: 40 }, { amount: 15 }], date: "2026-11-24" },
  ];
  it.each(cases)("$say", ({ say, items, date }) => {
    const log = parseQuickLog(say, TODAY);
    expect(log).not.toBeNull();
    expect(log!.items.map((i) => i.amount)).toEqual(items.map((i) => i.amount));
    items.forEach((it, n) => {
      if (it.type) expect(log!.items[n].type).toBe(it.type);
    });
    if (date) expect(log!.date).toBe(date);
  });

  it.each([
    "kitne paise bache hain?",
    "mera balance kitna hai",
    "kal 500 kharch karunga",
    "SIP kya hai",
    "mujhe 5000 chahiye",
    "kya 400 ka khana mehnga hai?",
    "meri tankhwah kab aayi",
  ])("%s is not a record", (q) => {
    expect(parseQuickLog(q, TODAY)).toBeNull();
  });
});

describe("Hinglish logging: a confirm card with the right category and date", () => {
  const card = async (say: string) => {
    const p = await proposeAction(say, ctx, NOW);
    expect(p).not.toBeNull();
    const v = p!.visuals[0];
    expect(v.type).toBe("action");
    return (v as { type: "action"; action: Record<string, unknown> }).action;
  };
  it("400 pe khana", async () => {
    expect(await card("400 pe khana")).toMatchObject({ amount: 400, categoryName: "Food", date: "2026-11-25" });
  });
  it("400 pe khana kharcha", async () => {
    expect(await card("400 pe khana kharcha")).toMatchObject({ amount: 400, categoryName: "Food" });
  });
  it("chai 20", async () => {
    expect(await card("chai 20")).toMatchObject({ amount: 20, categoryName: "Food", date: "2026-11-25" });
  });
  it("auto 80 kal: Transport, yesterday", async () => {
    expect(await card("auto 80 kal")).toMatchObject({ amount: 80, categoryName: "Transport", date: "2026-11-24" });
  });
  it("salary 50000 mili: income", async () => {
    expect(await card("salary 50000 mili")).toMatchObject({ amount: 50000, type: "income", categoryName: "Salary" });
  });
  it("two items in one message become two cards", async () => {
    const p = await proposeAction("chai 20 aur auto 80", ctx, NOW);
    expect(p!.visuals).toHaveLength(2);
  });
});
