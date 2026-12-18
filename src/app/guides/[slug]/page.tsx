import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArticleBody } from "@/components/help/RichText";
import { PublicPage } from "@/components/landing/PublicPage";
import { JsonLd } from "@/components/seo/JsonLd";
import { pageMetadata } from "@/config/seo";
import { breadcrumbData, guideStructuredData } from "@/config/structured-data";
import { GUIDES, guideBySlug } from "@/content/guides";
import { toolBySlug } from "@/content/tools";

export function generateStaticParams() {
  return GUIDES.map((g) => ({ slug: g.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const g = guideBySlug((await params).slug);
  if (!g) return {};
  return pageMetadata({ title: g.seoTitle ?? g.title, description: g.description, path: `/guides/${g.slug}`, type: "article" });
}

const dateLabel = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

const anchor = (heading: string) => heading.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

export default async function GuidePage({ params }: { params: Promise<{ slug: string }> }) {
  const guide = guideBySlug((await params).slug);
  if (!guide) notFound();
  const tools = guide.tools.map(toolBySlug).filter((t): t is NonNullable<typeof t> => !!t);
  const related = guide.related.map(guideBySlug).filter((g): g is NonNullable<typeof g> => !!g);

  return (
    <PublicPage>
      <JsonLd data={guideStructuredData(guide)} />
      <JsonLd
        data={breadcrumbData([
          { name: "Money guides", path: "/guides" },
          { name: guide.title, path: `/guides/${guide.slug}` },
        ])}
      />
      <nav aria-label="Breadcrumb" className="text-sm text-muted">
        <ol className="flex flex-wrap items-center gap-1.5">
          <li>
            <Link href="/guides" className="hover:text-fg">
              Money guides
            </Link>
          </li>
          <li aria-hidden>/</li>
          <li aria-current="page" className="line-clamp-1">
            {guide.title}
          </li>
        </ol>
      </nav>
      <article>
        <h1 className="mt-4 text-3xl font-semibold tracking-tight">{guide.title}</h1>
        <p className="mt-2 max-w-[62ch] text-muted">{guide.description}</p>
        <p className="mt-3 text-xs text-muted">
          Updated <time dateTime={guide.updated}>{dateLabel(guide.updated)}</time>
        </p>

        <nav aria-label="On this page" className="mt-8 rounded-lg border border-line p-4 text-sm">
          <p className="font-semibold">On this page</p>
          <ol className="mt-2 list-decimal space-y-1 pl-5 marker:text-muted">
            {guide.sections.map((s) => (
              <li key={s.heading}>
                <a href={`#${anchor(s.heading)}`} className="text-primary hover:underline">
                  {s.heading}
                </a>
              </li>
            ))}
          </ol>
        </nav>

        {guide.sections.map((s) => (
          <section key={s.heading} aria-labelledby={anchor(s.heading)} className="mt-10">
            <h2 id={anchor(s.heading)} className="scroll-mt-24 text-xl font-semibold">
              {s.heading}
            </h2>
            <div className="mt-4">
              <ArticleBody blocks={s.body} />
            </div>
          </section>
        ))}
      </article>

      {tools.length > 0 ? (
        <section aria-labelledby="tools" className="mt-12 rounded-lg border border-line bg-sunken p-5">
          <h2 id="tools" className="font-semibold">
            Work out your own numbers
          </h2>
          <ul className="mt-3 space-y-1.5 text-sm">
            {tools.map((t) => (
              <li key={t.slug}>
                <Link href={`/tools/${t.slug}`} className="font-medium text-primary hover:underline">
                  {t.name}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <div className="mt-10">
        <p className="max-w-[60ch] text-sm text-muted">
          FinTrack is a free expense tracker and budget app. Type what you spent in plain words, import bank statements and set budgets that warn you before you go over.
        </p>
        <Link href="/signup" className="mt-4 inline-block rounded-md bg-primary px-4 py-2.5 text-sm font-semibold text-primary-fg hover:bg-primary-hover">
          Create a free account
        </Link>
      </div>

      {related.length > 0 ? (
        <section aria-labelledby="related" className="mt-12 border-t border-line pt-8">
          <h2 id="related" className="font-semibold">
            Related guides
          </h2>
          <ul className="mt-3 space-y-1.5 text-sm">
            {related.map((r) => (
              <li key={r.slug}>
                <Link href={`/guides/${r.slug}`} className="text-primary hover:underline">
                  {r.title}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </PublicPage>
  );
}
