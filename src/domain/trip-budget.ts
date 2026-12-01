export const TRIP_LIMIT = 1_000_000;

export function tripBudgetAmount(value: string | undefined): number | undefined {
  if (!value || !/^\d+$/.test(value)) return undefined;
  const amount = Number(value);
  return amount > 0 && amount <= TRIP_LIMIT ? amount : undefined;
}

/** Recognize trip budgets in the current space's currency. */
export function tripBudgetFromQuestion(question: string, currency = "INR"): number | undefined {
  if (!/\b(?:trip|travel|vacation|holiday)\b/i.test(question)) return undefined;
  const amount = currency === "USD"
    ? /(?:\$\s*|\busd\s*|\bbudget(?:\s+of)?\s+)(\d[\d,]*)(?:\s*(k)\b)?(?![\d,.])/i
    : /(?:₹\s*|\b(?:inr|rs\.?)\s*|\bbudget(?:\s+of)?\s+)(\d[\d,]*)(?:\s*(k)\b)?(?![\d,.])/i;
  const match = amount.exec(question);
  if (!match) return undefined;
  return tripBudgetAmount(String(Number(match[1].replaceAll(",", "")) * (match[2] ? 1000 : 1)));
}
