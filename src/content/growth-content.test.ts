/**
 * Calculators and guides: every link inside them points at a real page, every cross-reference exists,
 * and titles and descriptions fit in a search result.
 */
import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { ARTICLES, type Block } from "@/content/help/articles";
import { GUIDES } from "@/content/guides";
import { TOOLS } from "@/content/tools";

const text = (blocks: Block[]) => blocks.flatMap((b) => ("text" in b ? [b.text] : b.items));
const links = (s: string) => [...s.matchAll(/\]\((\/[^)\s]*)\)/g)].map((m) => m[1]);

function resolves(href: string): boolean {
  const path = href.split("#")[0];
  const [, first, second] = path.split("/");
  if (first === "tools" && second) return TOOLS.some((t) => t.slug === second);
  if (first === "guides" && second) return GUIDES.some((g) => g.slug === second);
  if (first === "help" && second) return ARTICLES.some((a) => a.slug === second);
  return existsSync(join(process.cwd(), "src/app", path, "page.tsx")) || existsSync(join(process.cwd(), "src/app/(auth)", path, "page.tsx"));
}

describe("calculator and guide content", () => {
  it("has unique slugs", () => {
    expect(new Set(TOOLS.map((t) => t.slug)).size).toBe(TOOLS.length);
    expect(new Set(GUIDES.map((g) => g.slug)).size).toBe(GUIDES.length);
  });

  it("links only to pages that exist", () => {
    const all = [
      ...TOOLS.flatMap((t) => [...text(t.how), ...t.faqs.map((f) => f.a)]),
      ...GUIDES.flatMap((g) => g.sections.flatMap((s) => text(s.body))),
    ];
    for (const s of all) for (const l of links(s)) expect(resolves(l), l).toBe(true);
  });

  it("cross-references point at real tools and guides", () => {
    for (const t of TOOLS) for (const g of t.guides) expect(GUIDES.some((x) => x.slug === g), `${t.slug} -> ${g}`).toBe(true);
    for (const g of GUIDES) {
      for (const t of g.tools) expect(TOOLS.some((x) => x.slug === t), `${g.slug} -> ${t}`).toBe(true);
      for (const r of g.related) expect(GUIDES.some((x) => x.slug === r), `${g.slug} -> ${r}`).toBe(true);
    }
  });

  it("titles and descriptions fit in a search result", () => {
    for (const t of TOOLS) {
      expect(`${t.title} | FinTrack`.length, t.slug).toBeLessThanOrEqual(70);
      expect(t.description.length, t.slug).toBeLessThanOrEqual(165);
    }
    for (const g of GUIDES) {
      expect(`${g.seoTitle ?? g.title} | FinTrack`.length, g.slug).toBeLessThanOrEqual(70);
      expect(g.description.length, g.slug).toBeLessThanOrEqual(165);
    }
  });

  it("worked examples say their figures are made up", () => {
    const notes = [...TOOLS.flatMap((t) => t.how), ...GUIDES.flatMap((g) => g.sections.flatMap((s) => s.body))].filter((b) => b.t === "note");
    for (const n of notes) if ("text" in n && n.text.startsWith("Worked example")) expect(n.text).toContain("made-up figures");
  });
});
