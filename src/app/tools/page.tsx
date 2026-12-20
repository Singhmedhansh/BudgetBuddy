import type { Metadata } from "next";
import Link from "next/link";
import { PublicPage } from "@/components/landing/PublicPage";
import { JsonLd } from "@/components/seo/JsonLd";
import { staticPageMetadata } from "@/config/seo";
import { breadcrumbData } from "@/config/structured-data";
import { GUIDES } from "@/content/guides";
import { TOOLS } from "@/content/tools";

export const metadata: Metadata = staticPageMetadata("tools");

export default function ToolsPage() {
  return (
    <PublicPage width="max-w-4xl">
      <JsonLd data={breadcrumbData([{ name: "Free calculators", path: "/tools" }])} />
      <h1 className="text-3xl font-semibold tracking-tight">Free money calculators</h1>
      <p className="mt-2 max-w-[60ch] text-muted">
        Quick answers in your own currency, with the maths explained on each page. Nothing you type is saved or sent anywhere, and you don&apos;t need an account.
      </p>
      <ul className="mt-8 grid gap-4 sm:grid-cols-2">
        {TOOLS.map((t) => (
          <li key={t.slug}>
            <Link href={`/tools/${t.slug}`} className="block h-full rounded-lg border border-line bg-surface p-5 transition-colors hover:border-primary/50">
              <h2 className="font-semibold">{t.name}</h2>
              <p className="mt-1.5 text-sm text-muted">{t.intro}</p>
            </Link>
          </li>
        ))}
      </ul>
      <section aria-labelledby="guides" className="mt-14">
        <h2 id="guides" className="text-xl font-semibold">
          Guides that go with them
        </h2>
        <ul className="mt-4 space-y-2 text-sm">
          {GUIDES.slice(0, 6).map((g) => (
            <li key={g.slug}>
              <Link href={`/guides/${g.slug}`} className="font-medium text-primary hover:underline">
                {g.title}
              </Link>
            </li>
          ))}
        </ul>
        <Link href="/guides" className="mt-4 inline-block text-sm font-medium text-primary hover:underline">
          All guides
        </Link>
      </section>
    </PublicPage>
  );
}
