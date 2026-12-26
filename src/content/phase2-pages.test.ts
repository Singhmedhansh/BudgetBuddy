import { describe, expect, it } from "vitest";
import { emi, sip } from "@/domain/calculators";
import { BANK_PAGES } from "./bank-pages";
import { EMI_PAGES, LOANS, emiNeighbours, emiPageBySlug } from "./emi-pages";
import { amountSlug, inrWords } from "./money-words";
import { SIP_PAGES, sipNeighbours, sipPageBySlug } from "./sip-pages";

const fits = (pages: { slug: string; title: string; description: string }[]) => {
  expect(new Set(pages.map((p) => p.slug)).size).toBe(pages.length);
  expect(new Set(pages.map((p) => p.title)).size).toBe(pages.length);
  expect(new Set(pages.map((p) => p.description)).size).toBe(pages.length);
  for (const p of pages) {
    expect(p.title.length, p.slug).toBeLessThanOrEqual(70);
    expect(p.description.length, p.slug).toBeLessThanOrEqual(165);
    expect(p.slug, p.slug).toMatch(/^[a-z0-9-]+$/);
  }
};

describe("money words", () => {
  it("says amounts the Indian way", () => {
    expect(inrWords(50_000)).toBe("₹50,000");
    expect(inrWords(10_00_000)).toBe("₹10 lakh");
    expect(inrWords(11_61_695)).toBe("₹11.62 lakh");
    expect(inrWords(1_00_00_000)).toBe("₹1 crore");
    expect(amountSlug(10_00_000)).toBe("10-lakh");
    expect(amountSlug(1_00_00_000)).toBe("1-crore");
  });
});

describe("EMI pages", () => {
  it("use the calculator's formula at the named rate and tenure", () => {
    for (const p of EMI_PAGES) {
      expect(p.result).toEqual(emi(p.amount, p.rate, p.years * 12));
      expect(p.grid.length).toBe(p.rates.length);
      expect(p.title).toContain(`₹${p.result.emi.toLocaleString("en-IN")} a Month`);
    }
  });

  it("cover every loan amount once, with search-sized titles", () => {
    expect(EMI_PAGES.length).toBe(LOANS.reduce((n, l) => n + l.amounts.length, 0));
    fits(EMI_PAGES);
    expect(emiPageBySlug("10-lakh-personal-loan-emi")?.result.emi).toBe(emi(10_00_000, 12, 60).emi);
    expect(emiPageBySlug("1-crore-home-loan-emi")).toBeDefined();
  });

  it("link to similar loans without linking to themselves", () => {
    for (const p of EMI_PAGES) {
      const n = emiNeighbours(p);
      expect(n.length).toBeGreaterThan(0);
      expect(n.some((x) => x.slug === p.slug)).toBe(false);
    }
  });
});

describe("SIP pages", () => {
  it("use the calculator's formula at 12%", () => {
    for (const p of SIP_PAGES) expect(p.result).toEqual(sip(p.monthly, 12, p.years));
  });

  it("have search-sized titles and link to similar SIPs", () => {
    fits(SIP_PAGES);
    expect(sipPageBySlug("5000-sip-for-10-years")?.title).toBe("₹5,000 SIP for 10 Years: About ₹11.62 lakh at 12% (2026)");
    for (const p of SIP_PAGES) expect(sipNeighbours(p).some((x) => x.slug === p.slug)).toBe(false);
  });
});

describe("bank pages", () => {
  it("cover only banks the importer reads without the AI reader", () => {
    expect(BANK_PAGES.map((b) => b.slug)).toEqual(["hdfc-bank", "icici-bank", "sbi", "axis-bank", "kotak-bank"]);
    fits(BANK_PAGES);
  });
});
