/** Every breakdown must agree with total spending: by category, by account and by merchant. */
import { describe, expect, it } from "vitest";
import { merchantTotals, withCredits, type MerchantTxn } from "./analytics";
import { expensePosting, periodTotals, refundPosting, reversePosting, spendingByAccount, spendingByCategory, transferPosting, type LedgerAccount, type Posting } from "./ledger";

const accounts: LedgerAccount[] = [
  { id: "bank", kind: "asset", currency: "INR" },
  { id: "card", kind: "liability", currency: "INR" },
  { id: "food", kind: "expense", currency: "INR" },
  { id: "shop", kind: "expense", currency: "INR" },
];
const kinds = new Map(accounts.map((a) => [a.id, a.kind]));
const oct = new Date("2026-10-10T06:00:00Z");
const nov = new Date("2026-11-10T06:00:00Z");
const from = new Date("2026-11-01T00:00:00Z");
const to = new Date("2026-12-01T00:00:00Z");
const sum = (m: Map<string, number>) => [...m.values()].reduce((a, b) => a + b, 0);

const food = expensePosting({ id: "food", occurredAt: nov, amount: 2000, accountId: "bank", categoryId: "food" });
const buy = expensePosting({ id: "buy", occurredAt: nov, amount: 3499, accountId: "card", categoryId: "shop" });
const back = refundPosting({ id: "back", occurredAt: nov, amount: 499, accountId: "card" }, buy, []);
const older = expensePosting({ id: "older", occurredAt: oct, amount: 900, accountId: "bank", categoryId: "shop" });
const lateRefund = refundPosting({ id: "late", occurredAt: nov, amount: 900, accountId: "bank" }, older, []);
const move = transferPosting({ id: "move", occurredAt: nov, amount: 5000, fromAccountId: "bank", toAccountId: "card" });
const mistake = expensePosting({ id: "mistake", occurredAt: oct, amount: 212, accountId: "bank", categoryId: "food" });
const ledger: Posting[] = [food, buy, back, older, lateRefund, move, mistake, reversePosting(mistake, "undo", oct)];

describe("breakdowns agree with total spending", () => {
  const total = periodTotals(accounts, ledger, from, to).expenses;
  it("by category and by account", () => {
    expect(total).toBe(4100);
    expect(sum(spendingByCategory(accounts, ledger, from, to))).toBe(total);
    expect(sum(spendingByAccount(kinds, ledger, from, to))).toBe(total);
    expect(Object.fromEntries(spendingByAccount(kinds, ledger, from, to))).toEqual({ bank: 1100, card: 3000 });
  });
  it("keeps a net refund visible in the list, without a share of the total", () => {
    const list = withCredits([{ key: "Food", amount: 2000 }, { key: "Shopping", amount: -900 }, { key: "Nothing", amount: 0 }]);
    expect(list).toEqual([{ key: "Food", amount: 2000, percent: 100 }, { key: "Shopping", amount: -900, percent: 0 }]);
  });
});

const txn = (id: string, expenseAmount: number, o: Partial<MerchantTxn> = {}): MerchantTxn => ({ id, type: "expense", merchant: null, expenseAmount, ...o });

describe("merchant totals", () => {
  it("follows a reversed refund back to its merchant", () => {
    const rows = [txn("a", 12000, { merchant: "Target" }), txn("r1", -2010, { refundOf: "a" }), txn("v", 2010, { reversalOf: "r1" }), txn("r2", -2010, { refundOf: "a" })];
    expect(merchantTotals(rows)).toEqual([{ merchant: "Target", amount: 9990, count: 1 }]);
  });
  it("uses an original from outside the period for its name only", () => {
    const outside = [txn("old", 900, { merchant: "Myntra" })];
    const rows = [txn("n", 2000, { merchant: "Myntra" }), txn("r", -900, { refundOf: "old" })];
    expect(merchantTotals(rows, outside)).toEqual([{ merchant: "Myntra", amount: 1100, count: 1 }]);
  });
});
