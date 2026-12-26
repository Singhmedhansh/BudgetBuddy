import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PublicPage } from "@/components/landing/PublicPage";
import { JsonLd } from "@/components/seo/JsonLd";
import { Crumbs, PillLinks, SignupBox } from "@/components/seo-pages/Parts";
import { pageMetadata } from "@/config/seo";
import { breadcrumbData } from "@/config/structured-data";
import {
  COMPETITORS,
  COMPETITORS_CHECKED,
  FINTRACK_FACTS,
  alternativesSeo,
  alternativesSlug,
  alternativesTo,
  shortName,
  versusSlug,
} from "@/content/competitors";

const bySlug = (slug: string) => COMPETITORS.find((c) => alternativesSlug(c) === slug);

export function generateStaticParams() {
  return COMPETITORS.map((c) => ({ slug: alternativesSlug(c) }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const c = bySlug((await params).slug);
  if (!c) return {};
  const seo = alternativesSeo(c);
  return pageMetadata({ title: seo.title, description: seo.description, path: `/alternatives/${alternativesSlug(c)}`, absoluteTitle: true });
}

export default async function AlternativesPage({ params }: { params: Promise<{ slug: string }> }) {
  const app = bySlug((await params).slug);
  if (!app) notFound();
  const path = `/alternatives/${alternativesSlug(app)}`;
  const others = alternativesTo(app);
  const name = shortName(app);

  return (
    <PublicPage width="max-w-3xl">
      <JsonLd data={breadcrumbData([{ name: "Alternatives", path: "/alternatives" }, { name: `${name} alternatives`, path }])} />
      <Crumbs trail={[{ name: "Alternatives", path: "/alternatives" }, { name: `${name} alternatives` }]} />
      <h1 className="mt-4 text-3xl font-semibold tracking-tight">{name} alternatives</h1>
      <p className="mt-2 max-w-[62ch] text-muted">
        {app.closed ?? `${app.name}: ${app.what}`} Here are {others.length + 1} apps to compare, with prices and free
        plans as each app&rsquo;s own site showed them in {COMPETITORS_CHECKED}.
      </p>

      <ol className="mt-10 space-y-8">
        <li>
          <h2 className="text-xl font-semibold">1. FinTrack (this site)</h2>
          <p className="mt-1 text-[0.95rem]">An expense tracker and budget app with an AI assistant, Finn, that records spending from a plain sentence.</p>
          <ul className="mt-2 space-y-1 text-sm text-muted">
            <li>
              <strong className="text-fg">Price:</strong> {FINTRACK_FACTS.price}.
            </li>
            <li>
              <strong className="text-fg">Bank:</strong> {FINTRACK_FACTS.bank}.
            </li>
            <li>
              <strong className="text-fg">Coming from {name}:</strong> {app.fintrackDiff}
            </li>
          </ul>
          {!app.closed ? (
            <Link href={`/compare/${versusSlug(app)}`} className="mt-2 inline-block text-sm text-primary hover:underline">
              FinTrack vs {name}, side by side
            </Link>
          ) : null}
        </li>
        {others.map((o, i) => (
          <li key={o.slug}>
            <h2 className="text-xl font-semibold">
              {i + 2}. {o.name}
            </h2>
            <p className="mt-1 text-[0.95rem]">{o.what}</p>
            <ul className="mt-2 space-y-1 text-sm text-muted">
              <li>
                <strong className="text-fg">Price:</strong> {o.price}.
              </li>
              <li>
                <strong className="text-fg">Free:</strong> {o.free}.
              </li>
              <li>
                <strong className="text-fg">Best for:</strong> {o.betterFor}
              </li>
              <li>
                Source:{" "}
                <a href={o.source.url} rel="nofollow noopener" target="_blank" className="text-primary hover:underline">
                  {o.source.label}
                </a>
              </li>
            </ul>
          </li>
        ))}
      </ol>

      {!app.closed ? (
        <section className="mt-12">
          <h2 className="text-xl font-semibold">When {name} is still the better pick</h2>
          <p className="mt-2 max-w-[65ch] text-[0.95rem]">{app.betterFor}</p>
          <p className="mt-2 text-sm text-muted">
            Source for {name}:{" "}
            <a href={app.source.url} rel="nofollow noopener" target="_blank" className="text-primary hover:underline">
              {app.source.label}
            </a>
          </p>
        </section>
      ) : (
        <p className="mt-10 text-sm text-muted">
          Source:{" "}
          <a href={app.source.url} rel="nofollow noopener" target="_blank" className="text-primary hover:underline">
            {app.source.label}
          </a>
        </p>
      )}

      <p className="mt-8 max-w-[65ch] text-xs text-muted">
        Prices and plans change. Check each app&rsquo;s own site before you pay. FinTrack is not connected to any of these apps.
      </p>
      <SignupBox heading="Try FinTrack free" body="Import a bank statement or tell Finn what you spent, set budgets and get bill reminders by email. The free plan has no time limit." />
      <PillLinks
        heading="Other comparisons"
        links={COMPETITORS.filter((c) => c.slug !== app.slug).map((c) => ({ href: `/alternatives/${alternativesSlug(c)}`, label: `${shortName(c)} alternatives` }))}
      />
    </PublicPage>
  );
}
