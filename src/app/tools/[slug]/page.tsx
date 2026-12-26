import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArticleBody, Inline } from "@/components/help/RichText";
import { PublicPage } from "@/components/landing/PublicPage";
import { JsonLd } from "@/components/seo/JsonLd";
import { Calculator } from "@/components/tools/Calculators";
import { EmbedCode } from "@/components/tools/EmbedCode";
import { absoluteUrl, pageMetadata } from "@/config/seo";
import { breadcrumbData, toolStructuredData } from "@/config/structured-data";
import { guideBySlug } from "@/content/guides";
import { COUNTRY_TOOL_PAGES } from "@/content/country-tools";
import { TOOLS, toolBySlug } from "@/content/tools";

/** Ready-made tables for common figures, one per calculator that has them. */
const TABLES: Partial<Record<string, { href: string; label: string }>> = {
  salary: { href: "/salary", label: "In-hand salary for every CTC from 3 to 50 LPA" },
  emi: { href: "/emi", label: "EMIs for common personal, home, car and education loans" },
  sip: { href: "/sip", label: "What SIPs from ₹500 to ₹50,000 a month could grow to" },
};

export function generateStaticParams() {
  return TOOLS.map((t) => ({ slug: t.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const t = toolBySlug((await params).slug);
  if (!t) return {};
  return pageMetadata({ title: t.title, description: t.description, path: `/tools/${t.slug}` });
}

export default async function ToolPage({ params }: { params: Promise<{ slug: string }> }) {
  const tool = toolBySlug((await params).slug);
  if (!tool) notFound();
  const guides = tool.guides.map(guideBySlug).filter((g): g is NonNullable<typeof g> => !!g);
  const others = TOOLS.filter((t) => t.slug !== tool.slug);

  return (
    <PublicPage width="max-w-4xl">
      <JsonLd data={toolStructuredData(tool)} />
      <JsonLd
        data={breadcrumbData([
          { name: "Free calculators", path: "/tools" },
          { name: tool.name, path: `/tools/${tool.slug}` },
        ])}
      />
      <nav aria-label="Breadcrumb" className="text-sm text-muted">
        <ol className="flex flex-wrap items-center gap-1.5">
          <li>
            <Link href="/tools" className="hover:text-fg">
              Free calculators
            </Link>
          </li>
          <li aria-hidden>/</li>
          <li aria-current="page">{tool.name}</li>
        </ol>
      </nav>
      <h1 className="mt-4 text-3xl font-semibold tracking-tight">{tool.h1}</h1>
      <p className="mt-2 max-w-[62ch] text-muted">{tool.intro}</p>

      <div className="mt-8">
        <Calculator kind={tool.kind} />
      </div>
      <p className="mt-3 text-xs text-muted">Estimates only, for planning. Nothing you type here is saved or sent anywhere.</p>
      {COUNTRY_TOOL_PAGES.some((p) => p.toolSlug === tool.slug) ? (
        <p className="mt-2 text-sm text-muted">
          Also for:{" "}
          {COUNTRY_TOOL_PAGES.filter((p) => p.toolSlug === tool.slug).map((p, i) => (
            <span key={p.path}>
              {i > 0 ? ", " : null}
              <Link href={p.path} className="text-primary hover:underline">
                {p.country.short}
              </Link>
            </span>
          ))}
        </p>
      ) : null}
      {TABLES[tool.kind] ? (
        <p className="mt-2 text-sm">
          <Link href={TABLES[tool.kind]!.href} className="text-primary hover:underline">
            {TABLES[tool.kind]!.label}
          </Link>
        </p>
      ) : null}

      <section aria-labelledby="how" className="mt-12">
        <h2 id="how" className="text-xl font-semibold">
          How it works
        </h2>
        <div className="mt-4">
          <ArticleBody blocks={tool.how} />
        </div>
      </section>

      <section aria-labelledby="faq" className="mt-12">
        <h2 id="faq" className="text-xl font-semibold">
          Questions
        </h2>
        <dl className="mt-4 space-y-5 text-[0.95rem] leading-relaxed">
          {tool.faqs.map((f) => (
            <div key={f.q} className="max-w-[65ch]">
              <dt className="font-semibold">{f.q}</dt>
              <dd className="mt-1 text-muted">
                <Inline text={f.a} />
              </dd>
            </div>
          ))}
        </dl>
      </section>

      <div className="mt-12 rounded-lg border border-line bg-sunken p-5">
        <p className="font-semibold">See your real numbers</p>
        <p className="mt-1 max-w-[60ch] text-sm text-muted">
          FinTrack records spending when you type it in plain words, imports bank statements and warns you before a budget goes over. It is free to start.
        </p>
        <Link href="/signup" className="mt-4 inline-block rounded-md bg-primary px-4 py-2.5 text-sm font-semibold text-primary-fg hover:bg-primary-hover">
          Create a free account
        </Link>
      </div>

      {guides.length > 0 ? (
        <section aria-labelledby="read" className="mt-12">
          <h2 id="read" className="font-semibold">
            Read more
          </h2>
          <ul className="mt-3 space-y-1.5 text-sm">
            {guides.map((g) => (
              <li key={g.slug}>
                <Link href={`/guides/${g.slug}`} className="text-primary hover:underline">
                  {g.title}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <EmbedCode slug={tool.slug} name={tool.name} origin={absoluteUrl("/")} />

      <section aria-labelledby="more" className="mt-10">
        <h2 id="more" className="font-semibold">
          Other calculators
        </h2>
        <ul className="mt-3 flex flex-wrap gap-2 text-sm">
          {others.map((t) => (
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
