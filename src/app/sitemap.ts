import type { MetadataRoute } from "next";
import { ARTICLES } from "@/content/help/articles";
import { GUIDES } from "@/content/guides";
import { LEGAL_DOCS } from "@/content/legal";
import { BANK_PAGES, BANK_PAGES_UPDATED } from "@/content/bank-pages";
import { COMPETITORS, COMPETITOR_PAGES_UPDATED, VERSUS, alternativesSlug, versusSlug } from "@/content/competitors";
import { COUNTRY_PAGES_UPDATED, COUNTRY_TOOL_PAGES } from "@/content/country-tools";
import { EMI_PAGES, EMI_PAGES_UPDATED } from "@/content/emi-pages";
import { SALARY_PAGES, SALARY_PAGES_UPDATED } from "@/content/salary-pages";
import { SIP_PAGES, SIP_PAGES_UPDATED } from "@/content/sip-pages";
import { TOOLS } from "@/content/tools";
import { STATIC_PAGES, absoluteUrl } from "@/config/seo";

/**
 * Public, indexable pages only. Sign-in, sign-up, password pages and the signed-in app are noindex and left out,
 * so every entry here is a page that is meant to appear in search results.
 */
export default function sitemap(): MetadataRoute.Sitemap {
  return [
    ...Object.values(STATIC_PAGES).map((p) => ({ url: absoluteUrl(p.path), changeFrequency: p.changeFrequency, priority: p.priority })),
    ...ARTICLES.map((a) => ({ url: absoluteUrl(`/help/${a.slug}`), changeFrequency: "monthly" as const, priority: 0.6 })),
    ...TOOLS.map((t) => ({ url: absoluteUrl(`/tools/${t.slug}`), changeFrequency: "monthly" as const, priority: 0.7 })),
    ...SALARY_PAGES.map((p) => ({ url: absoluteUrl(`/salary/${p.slug}`), lastModified: SALARY_PAGES_UPDATED, changeFrequency: "yearly" as const, priority: 0.6 })),
    ...EMI_PAGES.map((p) => ({ url: absoluteUrl(`/emi/${p.slug}`), lastModified: EMI_PAGES_UPDATED, changeFrequency: "yearly" as const, priority: 0.6 })),
    ...SIP_PAGES.map((p) => ({ url: absoluteUrl(`/sip/${p.slug}`), lastModified: SIP_PAGES_UPDATED, changeFrequency: "yearly" as const, priority: 0.6 })),
    ...BANK_PAGES.map((p) => ({ url: absoluteUrl(`/bank-statement-import/${p.slug}`), lastModified: BANK_PAGES_UPDATED, changeFrequency: "monthly" as const, priority: 0.7 })),
    ...COMPETITORS.map((c) => ({ url: absoluteUrl(`/alternatives/${alternativesSlug(c)}`), lastModified: COMPETITOR_PAGES_UPDATED, changeFrequency: "monthly" as const, priority: 0.7 })),
    ...VERSUS.map((c) => ({ url: absoluteUrl(`/compare/${versusSlug(c)}`), lastModified: COMPETITOR_PAGES_UPDATED, changeFrequency: "monthly" as const, priority: 0.7 })),
    ...COUNTRY_TOOL_PAGES.map((p) => ({ url: absoluteUrl(p.path), lastModified: COUNTRY_PAGES_UPDATED, changeFrequency: "monthly" as const, priority: 0.6 })),
    ...GUIDES.map((g) => ({ url: absoluteUrl(`/guides/${g.slug}`), lastModified: g.updated, changeFrequency: "monthly" as const, priority: 0.7 })),
    ...LEGAL_DOCS.map((d) => ({ url: absoluteUrl(`/legal/${d.slug}`), changeFrequency: "yearly" as const, priority: 0.3 })),
  ];
}
