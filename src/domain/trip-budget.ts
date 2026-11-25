export const TRIP_LIMIT = 1_000_000;

export function tripBudgetAmount(value: string | undefined): number | undefined {
  if (!value || !/^\d+$/.test(value)) return undefined;
  const amount = Number(value);
  return amount > 0 && amount <= TRIP_LIMIT ? amount : undefined;
}

/** Recognize explicit INR budgets while leaving other trip questions to Finn. */
export function tripBudgetFromQuestion(question: string): number | undefined {
  if (!/\b(?:trip|travel|vacation|holiday)\b/i.test(question)) return undefined;
  const match = /(?:₹\s*|\b(?:inr|rs\.?)\s*|\bbudget(?:\s+of)?\s+)(\d[\d,]*)(?:\s*(k)\b)?(?![\d,.])/i.exec(question);
  if (!match) return undefined;
  return tripBudgetAmount(String(Number(match[1].replaceAll(",", "")) * (match[2] ? 1000 : 1)));
}
