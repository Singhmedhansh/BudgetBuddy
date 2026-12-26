import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { COMPETITORS, VERSUS, alternativesSeo, alternativesTo, versusSeo } from "./competitors";
import { COUNTRY_TOOL_PAGES, countryToolPage } from "./country-tools";
import { toolBySlug } from "./tools";

describe("competitor pages", () => {
  it("source every app from a page someone can open", () => {
    for (const c of COMPETITORS) expect(c.source.url, c.slug).toMatch(/^https:\/\//);
  });

  it("never list an app as its own alternative, or a closed app as an option", () => {
    for (const c of COMPETITORS) {
      const list = alternativesTo(c);
      expect(list.some((x) => x.slug === c.slug)).toBe(false);
      expect(list.some((x) => x.closed)).toBe(false);
    }
    expect(VERSUS.some((c) => c.closed)).toBe(false);
  });

  it("fit titles and descriptions in a search result", () => {
    const all = [...COMPETITORS.map(alternativesSeo), ...VERSUS.map(versusSeo)];
    expect(new Set(all.map((s) => s.title)).size).toBe(all.length);
    for (const s of all) {
      expect(s.title.length, s.title).toBeLessThanOrEqual(72);
      expect(s.description.length, s.title).toBeLessThanOrEqual(165);
    }
    expect(alternativesSeo(COMPETITORS[0]).description).toContain("23 March 2024");
  });
});

describe("country calculator pages", () => {
  it("cover each country for each calculator, in that country's currency", () => {
    expect(COUNTRY_TOOL_PAGES).toHaveLength(12);
    expect(countryToolPage("budget-calculator", "uk")?.country.currency).toBe("GBP");
    for (const p of COUNTRY_TOOL_PAGES) {
      expect(toolBySlug(p.toolSlug), p.path).toBeDefined();
      expect(p.title.length, p.path).toBeLessThanOrEqual(72);
      expect(p.description.length, p.path).toBeLessThanOrEqual(165);
    }
    expect(new Set(COUNTRY_TOOL_PAGES.map((p) => p.title)).size).toBe(12);
  });
});

describe("embeddable calculators", () => {
  it("are the only pages that may be framed", () => {
    const cfg = readFileSync(join(process.cwd(), "next.config.ts"), "utf8");
    expect(cfg).toContain('"/:path((?!embed/).*)"');
    expect(cfg).toContain("frame-ancestors *");
    expect(readFileSync(join(process.cwd(), "src/app/embed/[slug]/page.tsx"), "utf8")).toContain("privatePageMetadata(");
  });
});
