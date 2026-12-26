import { describe, expect, it } from "vitest";
import { inHandSalary } from "@/domain/calculators";
import { DEFAULT_ASSUMPTIONS, SALARY_PAGES, salaryNeighbours, salaryPage, salaryPageBySlug } from "./salary-pages";

describe("salary pages", () => {
  it("use the calculator's own answer for each CTC", () => {
    for (const p of SALARY_PAGES) {
      expect(p.result).toEqual(inHandSalary({ ctc: p.lpa * 100_000, ...DEFAULT_ASSUMPTIONS }));
      expect(p.title).toContain(`₹${p.result.inHandMonthly.toLocaleString("en-IN")} a Month`);
    }
  });

  it("puts 10 LPA at ₹73,125 a month with no income tax", () => {
    const p = salaryPage(10);
    expect(p.result.inHandMonthly).toBe(73_125);
    expect(p.result.totalTax).toBe(0);
    expect(p.description).toContain("no income tax");
  });

  it("has unique slugs, titles and descriptions of a usable length", () => {
    expect(new Set(SALARY_PAGES.map((p) => p.slug)).size).toBe(SALARY_PAGES.length);
    expect(new Set(SALARY_PAGES.map((p) => p.title)).size).toBe(SALARY_PAGES.length);
    expect(new Set(SALARY_PAGES.map((p) => p.description)).size).toBe(SALARY_PAGES.length);
    for (const p of SALARY_PAGES) {
      expect(p.description.length, p.slug).toBeLessThanOrEqual(160);
      expect(p.title.length, p.slug).toBeLessThanOrEqual(65);
    }
  });

  it("stays within the CTCs the calculator models without surcharge", () => {
    for (const p of SALARY_PAGES) expect(p.result.overCap).toBe(false);
  });

  it("links each page to its neighbours", () => {
    expect(salaryNeighbours(10).map((p) => p.lpa)).toEqual([8, 9, 11, 12]);
    expect(salaryNeighbours(3).map((p) => p.lpa)).toEqual([4, 5]);
    expect(salaryPageBySlug("10-lpa-in-hand-salary")?.lpa).toBe(10);
    expect(salaryPageBySlug("nope")).toBeUndefined();
  });
});
