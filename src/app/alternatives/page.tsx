import Link from "next/link";
import { PublicPage } from "@/components/landing/PublicPage";
import { JsonLd } from "@/components/seo/JsonLd";
import { STATIC_PAGES, staticPageMetadata } from "@/config/seo";
import { breadcrumbData } from "@/config/structured-data";
import { COMPETITORS, VERSUS, alternativesSlug, shortName, versusSlug } from "@/content/competitors";

export const metadata = staticPageMetadata("alternatives");

export default function AlternativesIndex() {
  return (
    <PublicPage width="max-w-3xl">
      <JsonLd data={breadcrumbData([{ name: "Alternatives", path: STATIC_PAGES.alternatives.path }])} />
      <h1 className="text-3xl font-semibold tracking-tight">Budget app alternatives and comparisons</h1>
      <p className="mt-2 max-w-[62ch] text-muted">
        Moving from another money app? Each page lists what the other apps cost and what their free plans cover, from each app&rsquo;s own site.
      </p>
      <h2 className="mt-10 text-xl font-semibold">Alternatives</h2>
      <ul className="mt-3 space-y-1.5">
        {COMPETITORS.map((c) => (
          <li key={c.slug}>
            <Link href={`/alternatives/${alternativesSlug(c)}`} className="text-primary hover:underline">
              {shortName(c)} alternatives
            </Link>
            {c.closed ? <span className="text-sm text-muted"> (Mint has closed)</span> : null}
          </li>
        ))}
      </ul>
      <h2 className="mt-10 text-xl font-semibold">Side by side</h2>
      <ul className="mt-3 space-y-1.5">
        {VERSUS.map((c) => (
          <li key={c.slug}>
            <Link href={`/compare/${versusSlug(c)}`} className="text-primary hover:underline">
              FinTrack vs {shortName(c)}
            </Link>
          </li>
        ))}
      </ul>
    </PublicPage>
  );
}
