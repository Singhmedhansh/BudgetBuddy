import { BRAND } from "@/config/brand";
import { absoluteUrl } from "@/config/seo";

/**
 * Structured data for the home page. It states only what is true and visible on the site:
 * no ratings, reviews, awards or user counts. The paid plan is not yet purchasable, so it is
 * deliberately not described as an offer; only the free plan is.
 */
export function homeStructuredData() {
  const origin = absoluteUrl("/");
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": `${origin}/#organization`,
        name: BRAND.name,
        url: origin,
        logo: absoluteUrl("/icon.svg"),
        description: BRAND.description,
      },
      {
        "@type": "WebSite",
        "@id": `${origin}/#website`,
        name: BRAND.name,
        url: origin,
        description: BRAND.description,
        inLanguage: "en",
        publisher: { "@id": `${origin}/#organization` },
      },
      {
        "@type": "SoftwareApplication",
        "@id": `${origin}/#app`,
        name: BRAND.name,
        url: origin,
        description: BRAND.description,
        applicationCategory: "FinanceApplication",
        operatingSystem: "Web",
        inLanguage: "en",
        publisher: { "@id": `${origin}/#organization` },
        offers: { "@type": "Offer", name: "FinTrack Free", price: "0", priceCurrency: "INR" },
      },
    ],
  };
}

/** Where a help article sits, as shown on the page: Help Centre, then the article. */
export function helpBreadcrumbData(slug: string, title: string) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Help Centre", item: absoluteUrl("/help") },
      { "@type": "ListItem", position: 2, name: title, item: absoluteUrl(`/help/${slug}`) },
    ],
  };
}

/** JSON for a <script type="application/ld+json"> tag. "<" is escaped so content can never close the tag early. */
export const jsonLdString = (data: unknown) => JSON.stringify(data).replace(/</g, String.raw`\u003c`);

/** A trail of pages, as shown in the breadcrumb on the page itself. */
export function breadcrumbData(trail: { name: string; path: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: trail.map((t, i) => ({ "@type": "ListItem", position: i + 1, name: t.name, item: absoluteUrl(t.path) })),
  };
}

/** A free calculator page: the calculator itself, and the questions answered on the page. */
export function toolStructuredData(tool: { slug: string; name: string; description: string; faqs: { q: string; a: string }[] }) {
  const url = absoluteUrl(`/tools/${tool.slug}`);
  const origin = absoluteUrl("/");
  const strip = (s: string) => s.replace(/\[([^\]]+)\]\([^)]+\)/g, "$1");
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebApplication",
        "@id": `${url}#app`,
        name: tool.name,
        url,
        description: tool.description,
        applicationCategory: "FinanceApplication",
        operatingSystem: "Web",
        inLanguage: "en",
        isAccessibleForFree: true,
        offers: { "@type": "Offer", price: "0", priceCurrency: "INR" },
        publisher: { "@id": `${origin}/#organization` },
      },
      {
        "@type": "FAQPage",
        "@id": `${url}#faq`,
        mainEntity: tool.faqs.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: strip(f.a) } })),
      },
    ],
  };
}

/** A guide, as an article published by FinTrack. */
export function guideStructuredData(guide: { slug: string; title: string; description: string; published: string; updated: string }) {
  const url = absoluteUrl(`/guides/${guide.slug}`);
  const origin = absoluteUrl("/");
  return {
    "@context": "https://schema.org",
    "@type": "Article",
    "@id": `${url}#article`,
    headline: guide.title,
    description: guide.description,
    url,
    mainEntityOfPage: url,
    inLanguage: "en",
    datePublished: guide.published,
    dateModified: guide.updated,
    image: absoluteUrl("/opengraph-image"),
    author: { "@type": "Organization", name: BRAND.name, url: origin },
    publisher: { "@type": "Organization", "@id": `${origin}/#organization`, name: BRAND.name, logo: { "@type": "ImageObject", url: absoluteUrl("/icon.svg") } },
  };
}

/** Questions answered on a page, as FAQPage data. Markdown links in the answers are reduced to their text. */
export function faqStructuredData(path: string, faqs: { q: string; a: string }[]) {
  const strip = (s: string) => s.replace(/\[([^\]]+)\]\([^)]+\)/g, "$1");
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    "@id": `${absoluteUrl(path)}#faq`,
    mainEntity: faqs.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: strip(f.a) } })),
  };
}
