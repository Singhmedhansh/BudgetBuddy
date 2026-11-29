import { formatMoney, parseAmount } from "@/domain/money";
import type { Facts } from "./grounding";

const currencyCodes: Record<string, string> = {
  "\u20b9": "INR", INR: "INR", RS: "INR", "$": "USD", USD: "USD",
  "\u20ac": "EUR", EUR: "EUR", "\u00a3": "GBP", GBP: "GBP",
};
const amount = /^(\u20b9|INR|Rs\.?|\$|USD|\u20ac|EUR|\u00a3|GBP)\s*((?:\d{1,2}(?:,\d{2})*,\d{3}|\d{1,3}(?:,\d{3})+|\d+)(?:\.\d{1,2})?)$/i;
const debit = "rent|subscriptions?|travel|food|groceries|bills?|transport|expenses?|insurance|utilities|fees|emi";
const credit = "salary|income|stipend|refund|cashback|bonus";
const movementPatterns = [
  { sign: -1, before: new RegExp(`^(?:pay|spend|spent|paid) (.+?) (?:on|for) (?:${debit})$`, "i"), after: new RegExp(`^(.+?) (?:${debit})(?: paid| diya)?$`, "i") },
  { sign: 1, before: new RegExp(`^(?:receive|received|get|got) (.+?) (?:in |as )?(?:${credit})$`, "i"), after: new RegExp(`^(.+?) (?:${credit}) (?:received|aayi|aaya|mili|mila)$`, "i") },
];

/** Arithmetic for a stated recurring monthly reduction; this does not assume current spending or an actual change. */
export function monthlyCutAnswer(question: string, currency: string): string | null {
  if (!/\b(?:if|suppose|what if)\b/i.test(question) || !/\b(?:cut|reduce|lower|decrease)\b/i.test(question) || !/\b(?:year|annually|annual)\b/i.test(question)) return null;
  const m = /\bby\s*(?:₹|\$|rs\.?|inr|usd)?\s*(\d[\d,]*(?:\.\d{1,2})?)\s*(?:a|per|each|every)\s+month\b/i.exec(question);
  if (!m) return null;
  try {
    const monthly = parseAmount(m[1].replace(/,/g, ""), currency);
    const annual = monthly * 12;
    if (monthly <= 0 || !Number.isSafeInteger(annual)) return null;
    return `If you consistently reduce that expense by ${formatMoney(monthly, currency)} each month, you would save ${formatMoney(annual, currency)} more over 12 months, assuming everything else stays the same.`;
  } catch { return null; }
}

/** Only compute a scenario when every amount has an explicit, recognized role. */
export function hypotheticalCashFlow(question: string): string | null {
  const match = /^(?:(?:pure )?hypothetical[^:]*:|(?:what if|suppose|assume|maan lo)\s*:?)\s*(.+?)(?:[.!?]\s+|,\s+)(?:(?:what(?:'s| is| are)|calculate|show|batao?)\s+)?(?:(?:the|my)\s+)?(?:end|ending|closing|final) balance(?:\s+(?:aur|and)\s+(?:the\s+)?total (?:kharcha|spending|expenses))?\b/i.exec(question);
  if (!match) return null;
  const [first, ...rest] = match[1]
    .split(/,\s+(?=\D)(?:(?:aur|and)\s+)?|;\s*|\s+(?:aur|and)\s+/i)
    .map((part) => part.trim());
  const start = /^(?:i start with|start with|starting with|opening balance(?: is)?)\s+(.+)$/i.exec(first ?? "") ??
    /^(.+?)\s+(?:se start|opening balance|to start)$/i.exec(first ?? "");
  if (!start || rest.length === 0) return null;
  const initial = amount.exec(start[1]);
  if (!initial) return null;
  const codeFor = (symbol: string) => currencyCodes[symbol.toUpperCase().replace(/\.$/, "")];
  const currency = codeFor(initial[1]);
  let expenses = 0;
  let income = 0;
  try {
    for (const part of rest) {
      const parsed = movementPatterns.flatMap(({ sign, before, after }) => {
        const match = before.exec(part) ?? after.exec(part);
        return match ? [{ sign, value: amount.exec(match[1]) }] : [];
      });
      if (parsed.length !== 1) return null;
      const [{ sign, value }] = parsed;
      if (!value || codeFor(value[1]) !== currency) return null;
      const minor = parseAmount(value[2], currency);
      if (sign > 0) income += minor;
      else expenses += minor;
    }
    const available = parseAmount(initial[2], currency) + income;
    if (!Number.isSafeInteger(available) || !Number.isSafeInteger(expenses)) return null;
    const spending = formatMoney(expenses, currency);
    const balance = formatMoney(available - expenses, currency);
    return /\b(?:hinglish|maan lo|se start|kharcha)\b/i.test(question)
      ? `Total kharcha ${spending} hua. Ending balance ${balance} hai.`
      : `Total spending was ${spending}. The ending balance is ${balance}.`;
  } catch {
    return null;
  }
}

/** Narrow current-month lookups that can be answered directly from complete, verified totals. */
export function hinglishLedgerAnswer(question: string, facts: Facts): string | null {
  const month = /^([a-z]+)(?: (\d{4}))?$/i.exec(facts.thisMonth.label);
  if (!month) return null;
  const current = `${month[1]}(?: ${month[2] ?? "\\d{4}"})?`;
  const spending = new RegExp(`^(?:${current} mein|is mahine) total kitna kharcha hua\\? (.+)$`, "i").exec(question);
  const accountAndIncome = new RegExp(`^upar jo accounts ke balances bataye, unka total kitna hai\\? aur (?:${current} mein|is mahine) kitni income aayi\\?`, "i");
  const currency = facts.space.currency;
  const money = (decimal: string) => formatMoney(parseAmount(decimal, currency), currency);

  if (accountAndIncome.test(question) && facts.accounts.length > 0) {
    const total = facts.accounts.filter((account) => !/credit|liabil|loan|debt/i.test(account.type)).reduce((sum, account) => sum + parseAmount(account.balance, currency), 0);
    return `Listed asset accounts ka total ${formatMoney(total, currency)} hai (card aur loan debt alag hai). ${facts.thisMonth.label} mein ${money(facts.thisMonth.income)} ki income record hui.`;
  }
  if (!spending || !/^food aur travel ka alag breakdown do\b/i.test(spending[1])) return null;
  const categories = facts.categories ?? [];
  const category = (name: string, re: RegExp) => {
    const matches = categories.filter((entry) => re.test(entry.name));
    if (matches.length === 0) return `${name} ka amount available category breakdown mein nahi mila.`;
    return matches.map((entry) => `${entry.name}: ${money(entry.thisMonth)}.`).join(" ");
  };
  return `${facts.thisMonth.label} mein total ${money(facts.thisMonth.spending)} kharcha hua. ${category("Food", /^food$/i)} ${category("Travel", /^(?:travel|transport)$/i)}`;
}
