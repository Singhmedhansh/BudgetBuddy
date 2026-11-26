import { describe, expect, it } from "vitest";
import { formatMoney } from "@/domain/money";
import { detectCalculation } from "../calculators";
import { looksLikeAction } from "../finn-actions";
import type { Facts } from "../grounding";
import { hypotheticalCashFlow } from "../read-only-answers";
import { detectScenario } from "../scenario";

const sequence = (length: number) => Array.from({ length }, (_, i) => i);
const currencies = [["INR", "\u20b9"], ["USD", "$"], ["EUR", "\u20ac"], ["GBP", "\u00a3"]];
const cashWording = [
  (s: string, e: string, i: string) => `What if I start with ${s}, pay ${e} for rent, and receive ${i} as salary, what is my ending balance?`,
  (s: string, e: string, i: string) => `Suppose opening balance is ${s}; ${e} insurance; ${i} refund received. Calculate the closing balance and total expenses.`,
  (s: string, e: string, i: string) => `Maan lo ${s} se start, ${e} travel, aur ${i} salary aayi. Final balance aur total kharcha batao.`,
  (s: string, e: string, i: string) => `Hypothetical: starting with ${s}, spent ${e} on groceries and got ${i} in cashback. Show the ending balance.`,
];
const cashCases = currencies.flatMap(([currency, symbol]) => cashWording.flatMap((wording) => sequence(25).map((n) => {
  const start = 100_000 + n * 127;
  const expense = n % 5 === 0 ? 200_025 : 15_000 + n * 433;
  const income = n % 7 === 0 ? 0 : 25_000 + n * 117;
  const input = (minor: number) => `${symbol}${(minor / 100).toFixed(2)}`;
  return { question: wording(input(start), input(expense), input(income)), currency, expense, balance: start + income - expense };
})));

const calculations = sequence(40).flatMap((n) => {
  const amount = 1_000 + n * 775;
  const rate = n % 11 === 0 ? 0 : 2 + (n % 17) / 2;
  const years = 1 + n % 9;
  const monthlyRate = rate / 1200;
  const months = years * 12;
  const emi = amount / sequence(months).reduce((sum, i) => sum + (1 + monthlyRate) ** -(i + 1), 0);
  const sip = sequence(months).reduce((value) => (value + amount) * (1 + monthlyRate), 0);
  const fd = sequence(years).reduce((value) => value * (1 + rate / 100), amount);
  return [
    { kind: "emi", field: "monthlyPayment", expected: emi, questions: [
      `What if I borrow ${amount} at ${rate}% for ${years} years? What is the EMI?`,
      `Suppose my loan is ${amount}, interest ${rate} percent, term ${months} months. Calculate the payment.`,
      `Maan lo ${amount} ka loan ${rate}% pe ${years} saal ke liye. EMI kitni hogi?`,
      `${amount} ka karza ${rate}% pe ${months} mahine ka, EMI kitni hogi`,
    ] },
    { kind: "sip", field: "futureValue", expected: sip, questions: [
      `What if I invest ${amount} monthly at ${rate}% for ${years} years?`,
      `Suppose I put ${amount} into a SIP each month at ${rate} percent for ${months} months.`,
      `Maan lo SIP ${amount} har mahine, ${rate}% return, ${years} saal mein kitna hoga?`,
      `SIP ${amount} at ${rate}% over ${months} mahine, final value kitni hai`,
    ] },
    { kind: "lumpsum", field: "futureValue", expected: fd, questions: [
      `What if I invest a lump sum of ${amount} at ${rate}% for ${years} years?`,
      `Assume a fixed deposit of ${amount} at ${rate} percent for ${months} months.`,
      `Maan lo ${amount} ka FD ${rate}% pe ${years} saal ke liye. Kitna banega?`,
      `${amount} ka FD ${rate}% return aur ${months} mahine, maturity kitni hogi`,
    ] },
  ].flatMap(({ questions, ...expected }) => questions.map((question) => ({ question, ...expected })));
});

const spendingCases = sequence(40).flatMap((n) => {
  const usual = 1_000 + 80 * n;
  const percent = 5 + 2.25 * n;
  return [
    `What if I cut Food spending by ${percent}%?`,
    `Food ka kharcha ${percent}% kam karun toh savings kitni hogi?`,
    `Maan lo Food spending ${percent} percent ghataun. Kitna bachega?`,
  ].map((question) => ({ question, usual, percent }));
});

describe("hypothetical finance evaluation", () => {
  it.each(cashCases)("cash flow: $question", ({ question, currency, expense, balance }) => {
    expect(looksLikeAction(question)).toBe(false);
    const answer = hypotheticalCashFlow(question);
    expect(answer).toContain(formatMoney(expense, currency));
    expect(answer).toContain(formatMoney(balance, currency));
  });

  it.each(calculations)("$kind: $question", ({ question, kind, field, expected }) => {
    expect(looksLikeAction(question)).toBe(false);
    const answer = detectCalculation(question);
    expect(answer?.kind).toBe(kind);
    expect(Math.abs(Number((answer as unknown as Record<string, string>)?.[field]) - expected)).toBeLessThan(0.00501);
  });

  it.each(spendingCases)("spending reduction: $question", ({ question, usual, percent }) => {
    expect(looksLikeAction(question)).toBe(false);
    const facts = { categories: [{ name: "Food", avg3m: String(usual) }] } as Facts;
    const answer = detectScenario(question, facts);
    expect(Number(answer?.savesPerMonth)).toBeCloseTo(usual * percent / 100, 2);
    expect(Number(answer?.newMonthly)).toBeCloseTo(usual * (100 - percent) / 100, 2);
  });

  it.each([
    "Suppose start with $100, pay \u20ac20 for groceries. Calculate the ending balance.",
    "Suppose start with $100, $20 mystery amount. Calculate the ending balance.",
    "Suppose start with $100, transfer $20 to savings. Calculate the ending balance.",
    "Suppose start with $10,00, $20 food. Calculate the ending balance.",
  ])("does not guess when inputs are ambiguous: %s", (question) => {
    expect(looksLikeAction(question)).toBe(false);
    expect(hypotheticalCashFlow(question)).toBeNull();
  });
});
