import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// ───────── fakes ─────────
const revalidatePath = vi.fn();
vi.mock("next/cache", () => ({ revalidatePath: (...a: unknown[]) => revalidatePath(...a) }));
const withinLimit = vi.fn<(...a: unknown[]) => Promise<boolean>>();
vi.mock("@/server/rate-limit", async (orig) => ({ ...(await orig<typeof import("@/server/rate-limit")>()), withinLimit: (...a: unknown[]) => withinLimit(...a) }));
const queries = { accounts: [] as unknown[], budgets: [] as unknown[], expense: [] as unknown[], income: [] as unknown[] };
vi.mock("@/server/queries", () => ({
  listAccounts: async () => queries.accounts,
  listBudgets: async () => queries.budgets,
  listCategories: async (_c: unknown, kind: string) => (kind === "income" ? queries.income : queries.expense),
}));

import { executeFinnAction, FINN_WRITES_PER_DAY, FINN_WRITES_PER_HOUR, finnEditOptions, undoFinnTransaction } from "./finn-execute";
import { looksLikeAction, proposeAction } from "./finn-actions";
import { resolveFinnIntent } from "./intent";

const U = (n: number) => `00000000-0000-4000-8000-0000000000${String(n).padStart(2, "0")}`;
const ACCT = U(1);
const CAT = U(2);
const BUDGET = U(3);
const KEY = U(9);

interface Fake {
  tables: Record<string, unknown>;
  rpcCalls: { fn: string; args: Record<string, unknown> }[];
  upserts: { table: string; row: Record<string, unknown>; opts: unknown }[];
  filters: { table: string; col: string; val: unknown }[];
  rpcResult: { data: unknown; error: { message: string } | null };
  upsertError: { message: string } | null;
}
function fakeSupabase(f: Fake) {
  return {
    from(table: string) {
      const b: Record<string, unknown> = {};
      for (const m of ["select", "is", "order", "gte", "lte"]) b[m] = () => b;
      b.eq = (col: string, val: unknown) => (f.filters.push({ table, col, val }), b);
      b.maybeSingle = async () => ({ data: f.tables[table] ?? null });
      b.upsert = async (row: Record<string, unknown>, opts: unknown) => (f.upserts.push({ table, row, opts }), { error: f.upsertError });
      b.then = (res: (v: unknown) => unknown) => res({ data: f.tables[table] ?? [] });
      return b;
    },
    rpc: async (fn: string, args: Record<string, unknown>) => (f.rpcCalls.push({ fn, args }), f.rpcResult),
  };
}

let fake: Fake;
const ctxWith = (over: Record<string, unknown> = {}) =>
  ({
    role: "editor",
    user: { id: U(50) },
    space: { id: "space-1", currency: "INR" },
    profile: { timezone: "Asia/Kolkata", country: "IN" },
    supabase: fakeSupabase(fake),
    ...over,
  }) as never;

const add = (over: Record<string, unknown> = {}) => ({ kind: "add_transaction", type: "expense", amount: 400, accountId: ACCT, categoryId: CAT, date: "2026-11-24", merchant: "Blue Tokai", clientKey: KEY, ...over });
const setLimit = (over: Record<string, unknown> = {}) => ({ kind: "set_budget_limit", budgetId: BUDGET, categoryId: CAT, amount: 6000, ...over });

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-11-24T10:00:00Z"));
  fake = { tables: { accounts: { id: ACCT }, categories: { id: CAT, kind: "expense" }, budgets: { id: BUDGET } }, rpcCalls: [], upserts: [], filters: [], rpcResult: { data: "txn-1", error: null }, upsertError: null };
  withinLimit.mockReset();
  withinLimit.mockResolvedValue(true);
  revalidatePath.mockClear();
  process.env.FINN_TRY_SECRET = "a-long-test-secret-value";
});
afterEach(() => vi.useRealTimers());

describe("executeFinnAction: the confirm step", () => {
  it("posts a confirmed transfer as balanced account entries and refuses the same account", async () => {
    const transfer = { kind: "transfer", amount: 100, fromAccountId: ACCT, toAccountId: U(6), date: "2026-11-24", clientKey: KEY };
    const r = await executeFinnAction(ctxWith(), transfer);
    expect(r.ok).toBe(true);
    expect(fake.rpcCalls[0].args).toMatchObject({ p_type: "transfer", p_amount: 10000, p_external_id: `finn:${KEY}` });
    expect(fake.rpcCalls[0].args.p_entries).toEqual(expect.arrayContaining([expect.objectContaining({ account_id: ACCT, amount: -10000 }), expect.objectContaining({ account_id: U(6), amount: 10000 })]));
    fake.rpcCalls.length = 0;
    expect((await executeFinnAction(ctxWith(), { ...transfer, toAccountId: ACCT })).ok).toBe(false);
    expect(fake.rpcCalls).toHaveLength(0);
  });
  it("a person who can only view the space cannot change anything, and nothing is read or written", async () => {
    for (const role of ["viewer", null, undefined]) {
      const r = await executeFinnAction(ctxWith({ role }), add());
      expect(r).toEqual({ ok: false, message: "You have view-only access to this space." });
    }
    expect(fake.rpcCalls).toHaveLength(0);
    expect(withinLimit).not.toHaveBeenCalled();
  });

  it("never trusts the copy that came back from the browser: anything not exactly a known action is refused before any query", async () => {
    const bad: unknown[] = [
      null,
      "add",
      {},
      { kind: "delete_everything" },
      add({ kind: "drop_table" }),
      add({ amount: -5 }),
      add({ amount: 0 }),
      add({ amount: 1e9 + 1 }),
      add({ amount: "400" }),
      add({ accountId: "not-a-uuid" }),
      add({ categoryId: "../../etc" }),
      add({ date: "yesterday" }),
      add({ date: "2026-11-24T00:00:00Z" }),
      add({ type: "transfer" }),
      add({ merchant: "x".repeat(81) }),
      add({ clientKey: "abc" }),
      setLimit({ budgetId: "nope" }),
      setLimit({ amount: -1 }),
    ];
    for (const raw of bad) expect(await executeFinnAction(ctxWith(), raw), JSON.stringify(raw)).toEqual({ ok: false, message: "That request is not valid any more. Ask again." });
    expect(fake.rpcCalls).toHaveLength(0);
    expect(fake.upserts).toHaveLength(0);
  });

  it("records an expense through the ledger function, once, with the confirmed details and an idempotency key", async () => {
    const r = await executeFinnAction(ctxWith(), add());
    expect(r).toEqual({ ok: true, message: "Saved. It is now in your transactions.", transactionId: "txn-1" });
    expect(fake.rpcCalls).toHaveLength(1);
    const { fn, args } = fake.rpcCalls[0];
    expect(fn).toBe("post_transaction");
    expect(args).toMatchObject({ p_space: "space-1", p_type: "expense", p_currency: "INR", p_amount: 40000, p_merchant: "Blue Tokai", p_description: null, p_external_id: `finn:${KEY}` });
    // double entry: money out of the account, into the category, and it balances
    const entries = args.p_entries as { account_id?: string; category_id?: string; amount: number }[];
    expect(entries.reduce((s, e) => s + e.amount, 0)).toBe(0);
    expect(entries).toEqual(expect.arrayContaining([expect.objectContaining({ account_id: ACCT, amount: -40000 }), expect.objectContaining({ category_id: CAT, amount: 40000 })]));
    expect(revalidatePath).toHaveBeenCalledWith("/app", "layout");
  });

  it("keeps the person's own words as the description Transactions shows, not 'Added by Finn'", async () => {
    await executeFinnAction(ctxWith(), add({ merchant: null, note: "Chai" }));
    expect(fake.rpcCalls[0].args).toMatchObject({ p_description: "Chai", p_merchant: null });
    expect(JSON.stringify(fake.rpcCalls[0].args)).not.toMatch(/Added by Finn/);
  });

  it("cleans the note: one line, no control characters, at most 80 characters; an empty note saves none", async () => {
    await executeFinnAction(ctxWith(), add({ note: "  Chai\n\tand   samosa  " }));
    expect(fake.rpcCalls[0].args.p_description).toBe("Chai and samosa");
    fake.rpcCalls.length = 0;
    await executeFinnAction(ctxWith(), add({ note: "   " }));
    expect(fake.rpcCalls[0].args.p_description).toBeNull();
    fake.rpcCalls.length = 0;
    expect(await executeFinnAction(ctxWith(), add({ note: "x".repeat(121) }))).toMatchObject({ ok: false });
  });

  it("a repeat confirm of the same card is the only thing called 'already saved'", async () => {
    fake.rpcResult = { data: null, error: { message: 'duplicate key value violates unique constraint "transactions_space_id_source_external_id_key"' } };
    expect(await executeFinnAction(ctxWith(), add())).toEqual({ ok: true, message: "That was already saved.", duplicate: true });
    fake.rpcResult = { data: "txn-1", error: null };
    const first = await executeFinnAction(ctxWith(), add({ clientKey: U(8) }));
    expect(first).toEqual({ ok: true, message: "Saved. It is now in your transactions.", transactionId: "txn-1" });
    expect(first).not.toHaveProperty("duplicate");
  });

  it("records income into the account from its source category", async () => {
    fake.tables.categories = { id: CAT, kind: "income" };
    await executeFinnAction(ctxWith(), add({ type: "income", amount: 65000 }));
    const entries = fake.rpcCalls[0].args.p_entries as { account_id?: string; category_id?: string; amount: number }[];
    expect(entries).toEqual(expect.arrayContaining([expect.objectContaining({ account_id: ACCT, amount: 6500000 }), expect.objectContaining({ category_id: CAT, amount: -6500000 })]));
  });

  it("only uses an account and category of THIS space (the lookups are scoped), and refuses ones that are missing, archived or of the wrong kind", async () => {
    await executeFinnAction(ctxWith(), add());
    expect(fake.filters).toEqual(expect.arrayContaining([{ table: "accounts", col: "space_id", val: "space-1" }, { table: "categories", col: "space_id", val: "space-1" }]));
    fake.rpcCalls.length = 0;
    for (const tables of [{ accounts: null, categories: { id: CAT, kind: "expense" } }, { accounts: { id: ACCT }, categories: null }, { accounts: { id: ACCT }, categories: { id: CAT, kind: "income" } }]) {
      fake.tables = tables;
      expect(await executeFinnAction(ctxWith(), add())).toEqual({ ok: false, message: "That account or category could not be found." });
    }
    expect(fake.rpcCalls).toHaveLength(0);
  });

  it("refuses a date in the future in the PERSON'S time zone, and accepts today there even when it is still yesterday in UTC", async () => {
    vi.setSystemTime(new Date("2026-11-24T19:00:00Z")); // 00:30 on the 25th in India
    expect((await executeFinnAction(ctxWith(), add({ date: "2026-11-25" }))).ok).toBe(true);
    expect(await executeFinnAction(ctxWith(), add({ date: "2026-11-26" }))).toEqual({ ok: false, message: "That date is in the future." });
    vi.setSystemTime(new Date("2026-11-24T19:00:00Z"));
    expect((await executeFinnAction(ctxWith({ profile: { timezone: "UTC", country: "IN" } }), add({ date: "2026-11-25" }))).ok).toBe(false); // the 25th is tomorrow in UTC
  });

  it("a repeat of the same confirmation is reported as already saved, not saved twice", async () => {
    fake.rpcResult = { data: null, error: { message: 'duplicate key value violates unique constraint "transactions_external_id"' } };
    expect(await executeFinnAction(ctxWith(), add())).toEqual({ ok: true, message: "That was already saved.", duplicate: true });
  });

  it("turns a database failure into a plain sentence with no database text", async () => {
    fake.rpcResult = { data: null, error: { message: 'new row violates row-level security policy for table "transactions"' } };
    const r = await executeFinnAction(ctxWith(), add());
    expect(r).toEqual({ ok: false, message: "You do not have permission to change this space." });
    fake.rpcResult = { data: null, error: { message: "connection reset by peer 10.0.0.7:5432" } };
    const r2 = await executeFinnAction(ctxWith(), add());
    expect(r2.ok).toBe(false);
    expect(r2.message).not.toMatch(/10\.0|connection|peer/);
  });
});

describe("executeFinnAction: the write rate limit", () => {
  it("counts per person per hour and per day, with the documented maximums", async () => {
    await executeFinnAction(ctxWith(), add());
    expect(withinLimit).toHaveBeenCalledTimes(2);
    const [hour, day] = withinLimit.mock.calls;
    expect(hour.slice(0, 1)).toEqual(["finn_write_hour"]);
    expect(hour[3]).toBe(FINN_WRITES_PER_HOUR);
    expect(day.slice(0, 1)).toEqual(["finn_write_day"]);
    expect(day[3]).toBe(FINN_WRITES_PER_DAY);
    expect(hour[1]).toMatch(/^[0-9a-f]{40}$/); // a hash, never the user id
    expect(hour[1]).toBe(day[1]);
  });

  it("over the hourly limit: nothing is written and the person is told, kindly", async () => {
    withinLimit.mockResolvedValueOnce(false);
    const r = await executeFinnAction(ctxWith(), add());
    expect(r.ok).toBe(false);
    expect(r.message).toMatch(/pausing\. Nothing was lost/);
    expect(fake.rpcCalls).toHaveLength(0);
  });

  it("over the daily limit: the same", async () => {
    withinLimit.mockResolvedValueOnce(true).mockResolvedValueOnce(false);
    expect((await executeFinnAction(ctxWith(), add())).ok).toBe(false);
    expect(fake.rpcCalls).toHaveLength(0);
  });

  it("if the limiter cannot count, nothing is written (fail closed)", async () => {
    const real = await vi.importActual<typeof import("@/server/rate-limit")>("@/server/rate-limit");
    withinLimit.mockImplementation((...a: unknown[]) => (real.withinLimit as (...x: unknown[]) => Promise<boolean>)(...a));
    delete process.env.FINN_TRY_SECRET;
    delete process.env.RECOVERY_COOKIE_SECRET;
    delete process.env.RATE_LIMIT_SECRET;
    const r = await executeFinnAction(ctxWith(), add());
    expect(r.ok).toBe(false);
    expect(fake.rpcCalls).toHaveLength(0);
  });

  it("a request that is refused for another reason does not use up the allowance", async () => {
    await executeFinnAction(ctxWith(), add({ date: "2030-01-01" }));
    fake.tables.accounts = null;
    await executeFinnAction(ctxWith(), add());
    expect(withinLimit).not.toHaveBeenCalled();
  });

  it("does not apply to changing a budget limit (it writes no ledger entry)", async () => {
    await executeFinnAction(ctxWith(), setLimit());
    expect(withinLimit).not.toHaveBeenCalled();
  });
});

describe("executeFinnAction: changing a budget limit", () => {
  it("sets the limit for that budget and category in this space, in minor units, replacing the old one", async () => {
    const r = await executeFinnAction(ctxWith(), setLimit());
    expect(r).toEqual({ ok: true, message: "Budget updated." });
    expect(fake.upserts).toEqual([{ table: "budget_allocations", row: { budget_id: BUDGET, category_id: CAT, space_id: "space-1", amount: 600000 }, opts: { onConflict: "budget_id,category_id" } }]);
    expect(fake.filters).toEqual(expect.arrayContaining([{ table: "budgets", col: "space_id", val: "space-1" }, { table: "categories", col: "kind", val: "expense" }]));
    expect(revalidatePath).toHaveBeenCalled();
  });

  it("refuses a budget or category that is not this space's, or that is archived", async () => {
    fake.tables.budgets = null;
    expect(await executeFinnAction(ctxWith(), setLimit())).toEqual({ ok: false, message: "That budget or category could not be found." });
    fake.tables.budgets = { id: BUDGET };
    fake.tables.categories = null;
    expect((await executeFinnAction(ctxWith(), setLimit())).ok).toBe(false);
    expect(fake.upserts).toHaveLength(0);
  });

  it("reports a database failure plainly", async () => {
    fake.upsertError = { message: "permission denied for table budget_allocations" };
    expect(await executeFinnAction(ctxWith(), setLimit())).toEqual({ ok: false, message: "You do not have permission to change this space." });
  });
});

describe("undoFinnTransaction", () => {
  const recent = () => ({ id: U(7), description: "Added by Finn", created_at: new Date(Date.now() - 3_600_000).toISOString() });

  it("reverses a transaction Finn added in this space within the last day", async () => {
    fake.tables.transactions = recent();
    expect(await undoFinnTransaction(ctxWith(), U(7))).toEqual({ ok: true, message: "Undone. Nothing was recorded." });
    expect(fake.rpcCalls).toEqual([{ fn: "reverse_transaction", args: { p_txn: U(7) } }]);
    expect(fake.filters).toEqual(expect.arrayContaining([{ table: "transactions", col: "space_id", val: "space-1" }]));
  });

  it("finds Finn's entries by their key, whatever the description says; older ones marked 'Added by Finn' still work", async () => {
    fake.tables.transactions = { ...recent(), description: "Chai", external_id: `finn:${KEY}` };
    expect((await undoFinnTransaction(ctxWith(), U(7))).ok).toBe(true);
    fake.rpcCalls.length = 0;
    fake.tables.transactions = { ...recent(), description: "Added by Finn", external_id: `ui:${KEY}` };
    expect((await undoFinnTransaction(ctxWith(), U(7))).ok).toBe(true);
  });

  it("an entry typed in by the person (a ui: key, their own description) is not Finn's to undo", async () => {
    fake.tables.transactions = { ...recent(), description: "Chai", external_id: `ui:${KEY}` };
    expect((await undoFinnTransaction(ctxWith(), U(7))).message).toMatch(/can no longer be undone here/);
    expect(fake.rpcCalls).toHaveLength(0);
  });

  it("refuses anything Finn did not add, anything older than a day, anything not found, and a bad id", async () => {
    for (const row of [{ ...recent(), description: "Rent" }, { ...recent(), created_at: new Date(Date.now() - 90_000_000).toISOString() }, null]) {
      fake.tables.transactions = row;
      expect((await undoFinnTransaction(ctxWith(), U(7))).message).toMatch(/can no longer be undone here/);
    }
    expect(await undoFinnTransaction(ctxWith(), "nope")).toEqual({ ok: false, message: "That entry could not be found." });
    expect(fake.rpcCalls).toHaveLength(0);
  });

  it("is not available to a viewer", async () => {
    fake.tables.transactions = recent();
    expect((await undoFinnTransaction(ctxWith({ role: "viewer" }), U(7))).ok).toBe(false);
    expect(fake.rpcCalls).toHaveLength(0);
  });
});

describe("finnEditOptions", () => {
  it("returns only names and ids of this space's active accounts and categories of the right kind", async () => {
    fake.tables.accounts = [{ id: ACCT, name: "HDFC" }];
    fake.tables.categories = [{ id: CAT, name: "Food" }];
    expect(await finnEditOptions(ctxWith(), "expense")).toEqual({ currency: "INR", accounts: [{ id: ACCT, name: "HDFC" }], categories: [{ id: CAT, name: "Food" }] });
  });
});

describe("proposing is not doing: nothing is written until the person confirms", () => {
  const acct = { id: ACCT, name: "HDFC Savings", type: "savings", isDefault: true };
  beforeEach(() => {
    queries.accounts = [acct];
    queries.expense = [{ id: CAT, name: "Food" }];
    queries.income = [{ id: U(4), name: "Salary" }];
    queries.budgets = [{ id: BUDGET, name: "Monthly", lines: [{ categoryId: CAT, carried: 0, status: { allocated: 500000 } }] }];
  });

  it.each([
    "transfer 100 from HDFC Savings to SBI Savings",
    "move 100 from HDFC Savings to SBI Savings",
    "send 100 from HDFC Savings to SBI Savings",
    "HDFC Savings se SBI Savings mein 100 transfer karo",
    "paid 100 to my card from HDFC Savings",
  ])("proposes a transfer without writing: %s", async (question) => {
    queries.accounts = [acct, { id: U(6), name: "SBI Savings", type: "savings" }, { id: U(7), name: "Card", type: "credit_card" }];
    const p = await proposeAction(question, ctxWith());
    expect(p?.visuals[0]).toMatchObject({ type: "action", action: { kind: "transfer", amount: 100, fromAccountId: ACCT, toAccountId: question.includes("card") ? U(7) : U(6) } });
    expect(fake.rpcCalls).toHaveLength(0);
    expect(p?.quick).not.toBe(true);
  });

  it.each(["transfer 100", "transfer 100 from HDFC Savings to HDFC Savings", "transfer 100 from HDFC Savings to unknown"])("asks when transfer accounts are unclear: %s", async (question) => {
    expect((await proposeAction(question, ctxWith()))?.visuals).toEqual([]);
  });
  it("routes an imperative transfer ending in a question mark to confirmation rather than the model", () => {
    expect(resolveFinnIntent("Can you transfer 100 from HDFC Savings to SBI Savings?").kind).toBe("draft_transaction");
  });

  it.each(["paid 500 for lunch with my credit card", "spent 1200 on groceries, paid by card"])("treats card as the payment method for an expense: %s", async (question) => {
    queries.accounts = [acct, { id: U(7), name: "Credit Card", type: "credit_card" }];
    const p = await proposeAction(question, ctxWith());
    expect(p?.visuals[0]).toMatchObject({ type: "action", action: { kind: "add_transaction", type: "expense", accountId: U(7) } });
  });

  it.each(["how much did I send to mom last month", "show money I sent to Rahul", "I want to move to a new flat, can I afford 20000 rent"])("does not draft a transfer for a question or plan: %s", async (question) => {
    expect(looksLikeAction(question)).toBe(false);
    expect(resolveFinnIntent(question).kind).not.toBe("draft_transaction");
    expect(await proposeAction(question, ctxWith())).toBeNull();
  });

  it("a plain spending message becomes a card to confirm, and writes nothing", async () => {
    const p = await proposeAction("400 on food", ctxWith());
    expect(p?.quick).toBe(true);
    expect(p?.visuals[0]).toMatchObject({ type: "action", action: { kind: "add_transaction", amount: 400, type: "expense", categoryId: CAT, accountId: ACCT } });
    expect(fake.rpcCalls).toHaveLength(0);
    expect(fake.upserts).toHaveLength(0);
  });

  it("a request to change a budget becomes a card too, and writes nothing", async () => {
    const p = await proposeAction("set my food budget to 6000", ctxWith());
    expect(p?.visuals[0]).toMatchObject({ type: "action", action: { kind: "set_budget_limit", amount: 6000, categoryId: CAT } });
    expect(fake.upserts).toHaveLength(0);
    expect(fake.rpcCalls).toHaveLength(0);
  });

  it("every card has its own idempotency key, so confirming twice cannot record twice", async () => {
    const p = await proposeAction("200 chai and 300 food", ctxWith());
    const keys = (p?.visuals ?? []).flatMap((v) => (v.type === "action" && v.action.kind === "add_transaction" ? [v.action.clientKey] : []));
    expect(keys.length).toBeGreaterThan(1);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it("a destructive or off-topic request is not an action at all (it goes to Finn as a question, which cannot change data)", async () => {
    for (const q of ["delete everything", "delete all my transactions", "remove my account", "what is a SIP?", "how much did I spend on food?"]) expect(await proposeAction(q, ctxWith()), q).toBeNull();
    expect(fake.rpcCalls).toHaveLength(0);
  });

  it("with no account it says so instead of inventing one", async () => {
    queries.accounts = [];
    const p = await proposeAction("400 on food", ctxWith());
    expect(p?.text).toMatch(/need an account/);
    expect(p?.visuals).toEqual([]);
  });
});

describe("mobile quick-record account selection", () => {
  it("drafts chai and uses the card explicitly named as the payment method", async () => {
    queries.accounts = [{ id: ACCT, name: "Bank", type: "savings" }, { id: U(6), name: "HDFC card", type: "credit_card" }];
    queries.expense = [{ id: CAT, name: "Food" }, { id: U(8), name: "Transport" }];
    expect((await proposeAction("\u20b9120 chai", ctxWith()))?.visuals[0]).toMatchObject({ type: "action", action: { type: "expense", amount: 120, accountId: ACCT } });
    expect((await proposeAction("\u20b9450 petrol on my card", ctxWith()))?.visuals[0]).toMatchObject({ type: "action", action: { type: "expense", amount: 450, accountId: U(6) } });
    queries.accounts.push({ id: U(7), name: "Axis card", type: "credit_card" });
    expect(await proposeAction("\u20b9450 petrol on my card", ctxWith())).toMatchObject({ text: expect.stringContaining("Which card"), visuals: [] });
    expect((await proposeAction("450 petrol using Axis card", ctxWith()))?.visuals[0]).toMatchObject({ type: "action", action: { accountId: U(7) } });
  });
  it("does not record money owed back as an expense", async () => {
    expect(await proposeAction("\u20b9300 udhaar to Tanmay", ctxWith())).toMatchObject({ text: expect.stringContaining("loan someone owes you"), visuals: [] });
  });
});
