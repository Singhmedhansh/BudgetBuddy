import type { Metadata } from "next";
import { pageMetadata } from "@/config/seo";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArticleBody } from "@/components/help/RichText";
import { PublicPage } from "@/components/landing/PublicPage";
import { LEGAL_DOCS, LEGAL_UPDATED, legalBySlug } from "@/content/legal";

/** A readable, link-safe id for a section heading, so "On this page" links and shared links work. */
const anchor = (heading: string) => heading.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

export function generateStaticParams() {
  return LEGAL_DOCS.map((d) => ({ doc: d.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ doc: string }> }): Promise<Metadata> {
  const d = legalBySlug((await params).doc);
  return d ? pageMetadata({ title: d.title, description: d.summary, path: `/legal/${d.slug}` }) : {};
}

export default async function LegalPage({ params }: { params: Promise<{ doc: string }> }) {
  const doc = legalBySlug((await params).doc);
  if (!doc) notFound();
  return (
    <PublicPage>
      <h1 className="text-3xl font-semibold tracking-tight">{doc.title}</h1>
      <p className="mt-2 text-sm text-muted">Last updated {LEGAL_UPDATED}</p>
      <p className="mt-5 max-w-[62ch] leading-relaxed text-muted">{doc.summary}</p>
      {doc.sections.length > 3 ? (
        <nav aria-label="On this page" className="mt-8 rounded-xl border border-line bg-surface p-5">
          <p className="text-sm font-semibold">On this page</p>
          <ol className="mt-3 grid gap-x-6 gap-y-1.5 text-sm sm:grid-cols-2">
            {doc.sections.map((s, i) => (
              <li key={s.heading}>
                <a href={`#${anchor(s.heading)}`} className="text-primary hover:underline">
                  {i + 1}. {s.heading}
                </a>
              </li>
            ))}
          </ol>
        </nav>
      ) : null}
      <div className="mt-10 space-y-10">
        {doc.sections.map((s) => (
          <section key={s.heading} aria-labelledby={anchor(s.heading)} className="scroll-mt-24">
            <h2 id={anchor(s.heading)} className="mb-3 text-lg font-semibold">
              {s.heading}
            </h2>
            <ArticleBody blocks={s.blocks} />
          </section>
        ))}
      </div>
      <nav aria-label="Other policies" className="mt-14 border-t border-line pt-6">
        <ul className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
          {LEGAL_DOCS.filter((d) => d.slug !== doc.slug).map((d) => (
            <li key={d.slug}>
              <Link href={`/legal/${d.slug}`} className="text-primary hover:underline">
                {d.title}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </PublicPage>
  );
}
