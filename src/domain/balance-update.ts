/**
 * "My bank shows ₹X": turning the balances a person types into the corrections to record. Pure, so it can be tested.
 * Each correction is posted as an adjustment, which never counts as spending or income and keeps the history intact.
 */
import { MoneyError, parseAmount, type CurrencyCode } from "./money";

export interface BalanceAccount {
  id: string;
  /** A card or loan: the person types what they owe, while the ledger holds it as a negative balance. */
  liability: boolean;
  /** The ledger balance now, in minor units, with its ledger sign. */
  ledgerBalance: number;
  currency: CurrencyCode;
}

export interface BalanceUpdates {
  changes: { accountId: string; amount: number }[];
  /** Accounts whose box held something that could not be read, by account id. */
  errors: Record<string, string>;
  /** How many boxes had anything in them. */
  entered: number;
}

/** An empty box leaves that account alone; so does a figure that already matches. */
export function balanceUpdates(accounts: BalanceAccount[], typed: Record<string, string>): BalanceUpdates {
  const out: BalanceUpdates = { changes: [], errors: {}, entered: 0 };
  for (const a of accounts) {
    const text = (typed[a.id] ?? "").trim();
    if (!text) continue;
    out.entered++;
    let value: number;
    try {
      value = parseAmount(text, a.currency);
    } catch (e) {
      out.errors[a.id] = e instanceof MoneyError ? e.message : "Enter an amount like 1500.50.";
      continue;
    }
    if (a.liability && value < 0) {
      out.errors[a.id] = "Enter the amount you owe as a positive number.";
      continue;
    }
    const target = a.liability ? 0 - value : value;
    const amount = target - a.ledgerBalance;
    if (amount !== 0) out.changes.push({ accountId: a.id, amount });
  }
  return out;
}
