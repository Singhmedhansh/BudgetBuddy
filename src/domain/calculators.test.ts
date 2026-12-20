import { describe, expect, it } from "vitest";
import { budgetSplit, emergencyFund, emi, formatInr, inHandSalary, monthlyForGoal, newRegimeTax, parseAmount, sip, studentBudget } from "./calculators";

describe("public calculators", () => {
  it("parses form amounts and formats rupees with Indian grouping", () => {
    expect(parseAmount("1,50,000")).toBe(150000);
    expect(parseAmount("₹ 2,500")).toBe(2500);
    expect(parseAmount("-5")).toBe(0);
    expect(parseAmount("abc")).toBe(0);
    expect(formatInr(1234567)).toBe("₹12,34,567");
  });

  it("EMI matches the standard reducing-balance formula", () => {
    // ₹5 lakh at 10% for 36 months is ₹16,134 a month (published bank calculators agree).
    const r = emi(500000, 10, 36);
    expect(r.emi).toBe(16134);
    expect(r.totalInterest).toBe(r.totalPaid - 500000);
    expect(emi(120000, 0, 12).emi).toBe(10000);
    expect(emi(0, 10, 12).emi).toBe(0);
  });

  it("SIP future value assumes payments at the start of each month", () => {
    // ₹5,000 a month for 10 years at 12%: about ₹11.6 lakh.
    const r = sip(5000, 12, 10);
    expect(r.invested).toBe(600000);
    expect(r.futureValue).toBeGreaterThan(1150000);
    expect(r.futureValue).toBeLessThan(1170000);
    expect(sip(1000, 0, 1)).toEqual({ invested: 12000, futureValue: 12000, gains: 0 });
  });

  it("50/30/20 split always adds back to take-home pay", () => {
    expect(budgetSplit(40000)).toEqual({ needs: 20000, wants: 12000, savings: 8000 });
    const odd = budgetSplit(33333, { needs: 60, wants: 20, savings: 20 });
    expect(odd.needs + odd.wants + odd.savings).toBe(33333);
  });

  it("savings goal monthly amount", () => {
    expect(monthlyForGoal(100000, 0, 10)).toBe(10000);
    expect(monthlyForGoal(100000, 40000, 12)).toBe(5000);
    expect(monthlyForGoal(100000, 120000, 12)).toBe(0);
    // A return lowers the amount needed.
    expect(monthlyForGoal(100000, 0, 12, 7)).toBeLessThan(8334);
  });

  it("emergency fund target and months to reach it", () => {
    expect(emergencyFund(20000, 6, 30000, 10000)).toEqual({ target: 120000, gap: 90000, monthsToReach: 9 });
    expect(emergencyFund(20000, 3, 90000, 0).monthsToReach).toBe(0);
    expect(emergencyFund(20000, 3, 0, 0).monthsToReach).toBeNull();
  });

  it("student budget shares and money left per day", () => {
    const r = studentBudget(15000, [
      { label: "Rent", amount: 8000 },
      { label: "Food", amount: 4000 },
    ]);
    expect(r.left).toBe(3000);
    expect(r.perDay).toBe(100);
    expect(r.lines[0].share).toBe(67);
  });

  it("new regime tax: nil up to ₹12 lakh, marginal relief just above, slabs beyond", () => {
    expect(newRegimeTax(1200000)).toBe(0);
    // Slab tax at ₹12.1 lakh is ₹61,500, but relief caps it at the ₹10,000 above the limit.
    expect(newRegimeTax(1210000)).toBe(10000);
    // ₹16 lakh: 20k + 40k + 60k = ₹1,20,000.
    expect(newRegimeTax(1600000)).toBe(120000);
    // ₹24 lakh: 20k + 40k + 60k + 80k + 100k = ₹3,00,000.
    expect(newRegimeTax(2400000)).toBe(300000);
  });

  it("in-hand salary for a ₹12 lakh CTC with PF on half the CTC as basic", () => {
    const r = inHandSalary({ ctc: 1200000, basicPct: 50, pf: true, pfCapped: false, professionalTax: 2500 });
    expect(r.employerPf).toBe(72000);
    expect(r.gross).toBe(1128000);
    expect(r.taxable).toBe(1053000);
    expect(r.totalTax).toBe(0);
    expect(r.inHandYearly).toBe(1128000 - 72000 - 2500);
    expect(r.inHandMonthly).toBe(Math.round(r.inHandYearly / 12));
  });

  it("in-hand salary above the rebate adds 4% cess", () => {
    const r = inHandSalary({ ctc: 2000000, basicPct: 40, pf: true, pfCapped: true, professionalTax: 0 });
    expect(r.employerPf).toBe(21600);
    expect(r.cess).toBe(Math.round(r.incomeTax * 0.04));
    expect(r.inHandYearly).toBe(r.gross - r.employeePf - r.totalTax);
  });
});

describe("currencies", () => {
  it("formats each currency the local way", async () => {
    const { formatAmount, currencySymbol, currencyForLocale, isCalcCurrency } = await import("./calculators");
    expect(formatAmount(1234567, "INR")).toBe("₹12,34,567");
    expect(formatAmount(1234567.4, "USD")).toBe("$1,234,567");
    expect(formatAmount(2500, "GBP")).toBe("£2,500");
    expect(currencySymbol("USD")).toBe("$");
    expect(currencySymbol("INR")).toBe("₹");
    expect(currencyForLocale("en-GB")).toBe("GBP");
    expect(currencyForLocale("de-DE")).toBe("EUR");
    expect(currencyForLocale("en")).toBe("INR");
    expect(isCalcCurrency("USD")).toBe(true);
    expect(isCalcCurrency("XYZ")).toBe(false);
  });

  it("reads amounts typed with any currency sign", async () => {
    const { parseAmount } = await import("./calculators");
    expect(parseAmount("$1,200")).toBe(1200);
    expect(parseAmount("€ 50")).toBe(50);
  });
});
