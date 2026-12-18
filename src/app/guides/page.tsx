import type { Metadata } from "next";
import Link from "next/link";
import { PublicPage } from "@/components/landing/PublicPage";
import { JsonLd } from "@/components/seo/JsonLd";
import { staticPageMetadata } from "@/config/seo";
import { breadcrumbData } from "@/config/structured-data";
import { GUIDES } from "@/content/guides";
import { TOOLS } from "@/content/tools";

export const metadata: Metadata = staticPageMetadata("guides");

export default function GuidesPage() {
  return (
    <PublicPage width="max-w-4xl">
      <JsonLd data={breadcrumbData([{ name: "Money guides", path: "/guides" }])} />
      <h1 className="text-3xl font-semibold tracking-tight">Money guides</h1>
      <p className="mt-2 max-w-[60ch] text-muted">Practical, plain-English guides to budgeting and saving for students and people starting out in India.</p>
      <ul className="mt-8 grid gap-4 sm:grid-cols-2">
        {GUIDES.map((g) => (
          <li key={g.slug}>
            <Link href={`/guides/${g.slug}`} className="block h-full rounded-lg border border-line bg-surface p-5 transition-colors hover:border-primary/50">
              <h2 className="font-semibold">{g.title}</h2>
              <p className="mt-1.5 text-sm text-muted">{g.description}</p>
            </Link>
          </li>
        ))}
      </ul>
      <section aria-labelledby="calcs" className="mt-14">
        <h2 id="calcs" className="text-xl font-semibold">
          Free calculators
        </h2>
        <ul className="mt-4 flex flex-wrap gap-2 text-sm">
          {TOOLS.map((t) => (
            <li key={t.slug}>
              <Link href={`/tools/${t.slug}`} className="inline-block rounded-full border border-line px-3 py-1.5 hover:border-primary/50">
                {t.name}
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </PublicPage>
  );
}
