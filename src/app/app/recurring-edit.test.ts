import { beforeEach, describe, expect, it, vi } from "vitest";

const { state } = vi.hoisted(() => ({
  state: {
    role: "editor",
    item: null as null | { id: string; kind: string; first_due: string; frequency: string },
    paid: 0,
    update: vi.fn(),
    updateError: null as null | { message: string },
  },
}));

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: (url: string) => { throw new Error(url); } }));
vi.mock("@/server/ledger-write", () => ({ friendlyDbError: (m: string) => m }));
vi.mock("@/server/planning", () => ({ todayFor: () => "2026-12-02" }));
vi.mock("@/server/context", () => ({
  atLeast: (r: string, min: string) => ["viewer", "editor", "admin", "owner"].indexOf(r) >= ["viewer", "editor", "admin", "owner"].indexOf(min),
  requireSpace: async () => ({
    role: state.role,
    user: { id: "u" },
    space: { id: "space", currency: "INR" },
    profile: { timezone: "Asia/Kolkata" },
    supabase: {
      from: (table: string) => {
        const chain: Record<string, unknown> = {
          select: () => chain,
          eq: () => (table === "recurring_payments" ? Promise.resolve({ count: state.paid }) : chain),
          maybeSingle: async () => ({ data: state.item }),
          update: (v: unknown) => {
            state.update(v);
            return { eq: () => ({ eq: async () => ({ error: state.updateError }) }) };
          },
        };
        return chain;
      },
    },
  }),
}));

import { updateRecurringAction } from "./planning-actions";

const ID = "11111111-1111-4111-8111-111111111111";
const ACC = "22222222-2222-4222-8222-222222222222";
const CAT = "33333333-3333-4333-8333-333333333333";
const form = (over: Record<string, string> = {}) => {
  const f = new FormData();
  const base: Record<string, string> = {
    id: ID, kind: "bill", name: "Electricity", amount: "1,250", frequency: "quarterly", firstDue: "2026-12-10",
    endsOn: "", accountId: ACC, categoryId: CAT, remindDays: "5", notes: "",
  };
  for (const [k, v] of Object.entries({ ...base, ...over })) f.set(k, v);
  return f;
};
const run = async (f: FormData) => {
  try { return { result: await updateRecurringAction(undefined, f), redirect: "" }; } catch (e) { return { result: undefined, redirect: (e as Error).message }; }
};

beforeEach(() => {
  state.role = "editor";
  state.item = { id: ID, kind: "bill", first_due: "2026-11-05", frequency: "monthly" };
  state.paid = 0;
  state.update.mockReset();
  state.updateError = null;
});

describe("edit a bill, subscription or expected income", () => {
  it("saves every field, including a new schedule, while nothing has been paid", async () => {
    const r = await run(form());
    expect(r.redirect).toBe("/app/bills?updated=1");
    expect(state.update).toHaveBeenCalledWith(expect.objectContaining({
      name: "Electricity", amount: 125_000, frequency: "quarterly", first_due: "2026-12-10", account_id: ACC, category_id: CAT, remind_days: 5, ends_on: null,
    }));
  });

  it("keeps the stored schedule once a payment has been recorded, whatever the form says", async () => {
    state.paid = 2;
    await run(form({ frequency: "weekly", firstDue: "2027-01-01", amount: "1300" }));
    expect(state.update).toHaveBeenCalledWith(expect.objectContaining({ frequency: "monthly", first_due: "2026-11-05", amount: 130_000 }));
  });

  it("works without schedule fields (the locked form does not send them)", async () => {
    state.paid = 1;
    const f = form();
    f.delete("frequency");
    f.delete("firstDue");
    const r = await run(f);
    expect(r.redirect).toBe("/app/bills?updated=1");
    expect(state.update).toHaveBeenCalledWith(expect.objectContaining({ frequency: "monthly", first_due: "2026-11-05" }));
  });

  it("sends income back to the income list", async () => {
    state.item = { id: ID, kind: "income", first_due: "2026-11-05", frequency: "monthly" };
    expect((await run(form({ kind: "income" }))).redirect).toBe("/app/income?updated=1");
  });

  it("refuses a blank name, a bad amount, an end date before the start and an unknown item", async () => {
    expect((await run(form({ name: " " }))).result?.fieldErrors?.name).toBeTruthy();
    expect((await run(form({ amount: "abc" }))).result?.fieldErrors?.amount).toBeTruthy();
    expect((await run(form({ endsOn: "2026-12-01" }))).result?.fieldErrors?.endsOn).toMatch(/on or after/);
    state.item = null;
    expect((await run(form())).result?.error).toMatch(/could not be found/);
    expect(state.update).not.toHaveBeenCalled();
  });

  it("will not turn one kind of item into another", async () => {
    expect((await run(form({ kind: "subscription" }))).result?.error).toMatch(/could not be found/);
    expect(state.update).not.toHaveBeenCalled();
  });

  it("a view-only person can change nothing", async () => {
    state.role = "viewer";
    expect((await run(form())).result?.error).toMatch(/view-only/);
    expect(state.update).not.toHaveBeenCalled();
  });

  it("shows the database's refusal and echoes what was typed", async () => {
    state.updateError = { message: "Choose an account and category" };
    const r = await run(form({ name: "Typed name" }));
    expect(r.result?.error).toBe("Choose an account and category");
    expect(r.result?.values?.name).toBe("Typed name");
  });
});
