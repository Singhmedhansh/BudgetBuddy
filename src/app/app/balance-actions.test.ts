import { beforeEach, describe, expect, it, vi } from "vitest";

const BANK = "11111111-1111-4111-8111-111111111111";
const CARD = "22222222-2222-4222-8222-222222222222";
const KEY = "33333333-3333-4333-8333-333333333333";

const accounts = [
  { id: BANK, name: "HDFC", type: "savings", currency: "INR" },
  { id: CARD, name: "Card", type: "credit_card", currency: "INR" },
];
let balances: { data: unknown; error: { message: string } | null };
const posted: { posting: { type: string; entries: { accountId?: string; amount: number }[] }; description?: string; clientKey?: string }[] = [];
let failFor: string | null = null;

vi.mock("next/cache", () => ({ revalidatePath: () => undefined }));
vi.mock("@/server/queries", () => ({ listAccounts: async () => accounts }));
vi.mock("@/server/ledger-write", () => ({
  persistPosting: async (_db: unknown, args: (typeof posted)[number]) => {
    if (failFor && args.posting.entries[0].accountId === failFor) return { error: "refused" };
    posted.push(args);
    return {};
  },
}));
vi.mock("@/server/context", () => ({
  requireSpace: async () => ({
    space: { id: "s1", currency: "INR" },
    supabase: {
      from: (table: string) => {
        const chain = {
          select: () => chain,
          eq: () => chain,
          maybeSingle: async () => ({ data: { id: "equity" } }),
          then: (resolve: (v: unknown) => unknown) => resolve(table === "account_balances" ? balances : { data: null, error: null }),
        };
        return chain;
      },
    },
  }),
}));

import { updateBalancesAction } from "./balance-actions";

const submit = (fields: Record<string, string>) => {
  const form = new FormData();
  for (const [k, v] of Object.entries(fields)) form.set(k, v);
  return updateBalancesAction(undefined, form);
};

beforeEach(() => {
  posted.length = 0;
  failFor = null;
  balances = { data: [{ account_id: BANK, ledger_balance: 840_000 }, { account_id: CARD, ledger_balance: -200_000 }], error: null };
});

describe("updating balances from the dashboard", () => {
  it("records only the difference, as an adjustment, for the boxes filled in", async () => {
    const out = await submit({ [`balance_${BANK}`]: "10000", [`balance_${CARD}`]: "", key: KEY });
    expect(out.notice).toBe("Updated HDFC.");
    expect(posted).toHaveLength(1);
    expect(posted[0].posting.type).toBe("adjustment");
    expect(posted[0].posting.entries[0]).toEqual({ accountId: BANK, amount: 160_000 });
    expect(posted[0].description).toBe("Balance update");
    expect(posted[0].clientKey).toBe(`balance:${KEY}:${BANK}`);
  });

  it("changes nothing when the balances cannot be read", async () => {
    balances = { data: null, error: { message: "down" } };
    const out = await submit({ [`balance_${BANK}`]: "10000" });
    expect(out.error).toMatch(/nothing was changed/);
    expect(posted).toHaveLength(0);
  });

  it("changes nothing when any box cannot be read", async () => {
    const out = await submit({ [`balance_${BANK}`]: "10000", [`balance_${CARD}`]: "lots" });
    expect(out.fieldErrors?.[CARD]).toBeTruthy();
    expect(out.values?.[BANK]).toBe("10000");
    expect(posted).toHaveLength(0);
  });

  it("ignores an account id that is not one of this person's", async () => {
    const out = await submit({ "balance_44444444-4444-4444-8444-444444444444": "5" });
    expect(out.error).toMatch(/at least one/);
    expect(posted).toHaveLength(0);
  });

  it("says what was updated before a failure", async () => {
    failFor = CARD;
    const out = await submit({ [`balance_${BANK}`]: "10000", [`balance_${CARD}`]: "1500" });
    expect(out.error).toBe("Card was not updated: refused Updated before that: HDFC.");
  });
});
