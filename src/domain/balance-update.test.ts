import { describe, expect, it } from "vitest";
import { balanceUpdates, type BalanceAccount } from "./balance-update";

const bank: BalanceAccount = { id: "bank", liability: false, ledgerBalance: 840_000, currency: "INR" };
const cash: BalanceAccount = { id: "cash", liability: false, ledgerBalance: 50_000, currency: "INR" };
const card: BalanceAccount = { id: "card", liability: true, ledgerBalance: -200_000, currency: "INR" };

describe("balance corrections", () => {
  it("a spend counted twice is put back: the bank really holds 1,600 more", () => {
    expect(balanceUpdates([bank], { bank: "10,000" }).changes).toEqual([{ accountId: "bank", amount: 160_000 }]);
  });
  it("lowers a balance too", () => {
    expect(balanceUpdates([bank], { bank: "8000.50" }).changes).toEqual([{ accountId: "bank", amount: -39_950 }]);
  });
  it("leaves empty and already-matching accounts alone", () => {
    const r = balanceUpdates([bank, cash], { bank: "8400", cash: "  " });
    expect(r).toEqual({ changes: [], errors: {}, entered: 1 });
  });
  it("a card takes the amount owed", () => {
    expect(balanceUpdates([card], { card: "1500" }).changes).toEqual([{ accountId: "card", amount: 50_000 }]);
    expect(balanceUpdates([card], { card: "0" }).changes).toEqual([{ accountId: "card", amount: 200_000 }]);
  });
  it("an overdrawn bank account can be negative; money owed cannot", () => {
    expect(balanceUpdates([cash], { cash: "-100" }).changes).toEqual([{ accountId: "cash", amount: -60_000 }]);
    expect(balanceUpdates([card], { card: "-100" }).errors.card).toMatch(/positive/);
  });
  it("says which box could not be read, and posts nothing for it", () => {
    const r = balanceUpdates([bank, cash], { bank: "ten", cash: "10.999" });
    expect(Object.keys(r.errors)).toEqual(["bank", "cash"]);
    expect(r.changes).toEqual([]);
  });
});
