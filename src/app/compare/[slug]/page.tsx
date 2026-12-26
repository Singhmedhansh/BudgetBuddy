import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PublicPage } from "@/components/landing/PublicPage";
import { JsonLd } from "@/components/seo/JsonLd";
import { Crumbs, PillLinks, SignupBox } from "@/components/seo-pages/Parts";
import { pageMetadata } from "@/config/seo";
import { breadcrumbData } from "@/config/structured-data";
import { COMPETITORS_CHECKED, FINTRACK_FACTS, VERSUS, alternativesSlug, shortName, versusSeo, versusSlug } from "@/content/competitors";

const bySlug = (slug: string) => VERSUS.find((c) => versusSlug(c) === slug);

export function generateStaticParams() {
  return VERSUS.map((c) => ({ slug: versusSlug(c) }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const c = bySlug((await params).slug);
  if (!c) return {};
  const seo = versusSeo(c);
  return pageMetadata({ title: seo.title, description: seo.description, path: `/compare/${versusSlug(c)}`, absoluteTitle: true });
}

export default async function ComparePage({ params }: { params: Promise<{ slug: string }> }) {
  const app = bySlug((await params).slug);
  if (!app) notFound();
  const path = `/compare/${versusSlug(app)}`;
  const name = shortName(app);
  const rows: [string, string, string][] = [
    ["Price", FINTRACK_FACTS.price, app.price],
    ["Free plan", FINTRACK_FACTS.free, app.free],
    ["Bank connection", FINTRACK_FACTS.bank, app.bank],
    ["Recording spending", FINTRACK_FACTS.entry, app.entry],
    ["Where it runs", FINTRACK_FACTS.platforms, app.platforms],
  ];

  return (
    <PublicPage width="max-w-4xl">
      <JsonLd data={breadcrumbData([{ name: "Compare", path: "/alternatives" }, { name: `FinTrack vs ${name}`, path }])} />
      <Crumbs trail={[{ name: "Compare", path: "/alternatives" }, { name: `FinTrack vs ${name}` }]} />
      <h1 className="mt-4 text-3xl font-semibold tracking-tight">FinTrack vs {name}</h1>
      <p className="mt-2 max-w-[62ch] text-muted">
        {app.name}: {app.what} FinTrack is an expense tracker and budget app with an AI assistant, Finn. Facts about {name} are from its own page, checked in{" "}
        {COMPETITORS_CHECKED}.
      </p>

      <div className="mt-8 overflow-x-auto">
        <table className="w-full min-w-[36rem] text-sm">
          <thead>
            <tr className="border-b border-line text-left text-muted">
              <th className="w-40 py-2 pr-4 font-medium"></th>
              <th className="py-2 pr-4 font-medium">FinTrack</th>
              <th className="py-2 font-medium">{name}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(([label, a, b]) => (
              <tr key={label} className="border-b border-line/60 align-top">
                <th scope="row" className="py-2.5 pr-4 text-left font-medium">
                  {label}
                </th>
                <td className="py-2.5 pr-4">{a}</td>
                <td className="py-2.5">{b}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <section className="mt-10 grid gap-6 sm:grid-cols-2">
        <div>
          <h2 className="text-lg font-semibold">Pick {name} if</h2>
          <p className="mt-2 text-[0.95rem]">{app.betterFor}</p>
        </div>
        <div>
          <h2 className="text-lg font-semibold">Pick FinTrack if</h2>
          <p className="mt-2 text-[0.95rem]">{app.fintrackDiff}</p>
        </div>
      </section>

      <p className="mt-8 text-sm text-muted">
        Source for {name}:{" "}
        <a href={app.source.url} rel="nofollow noopener" target="_blank" className="text-primary hover:underline">
          {app.source.label}
        </a>
        . Prices change, so check before you pay.
      </p>
      <p className="mt-2 text-sm">
        <Link href={`/alternatives/${alternativesSlug(app)}`} className="text-primary hover:underline">
          Every {name} alternative we compared
        </Link>
      </p>
      <SignupBox heading="Try FinTrack free" body="Import a bank statement or tell Finn what you spent, set budgets and get bill reminders by email. The free plan has no time limit." />
      <PillLinks heading="Other comparisons" links={VERSUS.filter((c) => c.slug !== app.slug).map((c) => ({ href: `/compare/${versusSlug(c)}`, label: `FinTrack vs ${shortName(c)}` }))} />
    </PublicPage>
  );
}
