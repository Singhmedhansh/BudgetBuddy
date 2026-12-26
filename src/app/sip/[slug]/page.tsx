import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PublicPage } from "@/components/landing/PublicPage";
import { JsonLd } from "@/components/seo/JsonLd";
import { Crumbs, Faqs, PillLinks, SignupBox } from "@/components/seo-pages/Parts";
import { pageMetadata } from "@/config/seo";
import { breadcrumbData, faqStructuredData } from "@/config/structured-data";
import { formatInr } from "@/domain/calculators";
import { inrWords } from "@/content/money-words";
import { SIP_HEADLINE_RATE, SIP_PAGES, sipNeighbours, sipPageBySlug } from "@/content/sip-pages";

export function generateStaticParams() {
  return SIP_PAGES.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const p = sipPageBySlug((await params).slug);
  if (!p) return {};
  return pageMetadata({ title: p.title, description: p.description, path: `/sip/${p.slug}`, absoluteTitle: true });
}

export default async function SipPageView({ params }: { params: Promise<{ slug: string }> }) {
  const page = sipPageBySlug((await params).slug);
  if (!page) notFound();
  const path = `/sip/${page.slug}`;
  const r = page.result;
  const crumb = `${formatInr(page.monthly)} for ${page.years} years`;

  return (
    <PublicPage width="max-w-3xl">
      <JsonLd data={faqStructuredData(path, page.faqs)} />
      <JsonLd data={breadcrumbData([{ name: "SIP returns", path: "/sip" }, { name: crumb, path }])} />
      <Crumbs trail={[{ name: "SIP returns", path: "/sip" }, { name: crumb }]} />
      <h1 className="mt-4 text-3xl font-semibold tracking-tight">{page.h1}</h1>
      <p className="mt-3 text-lg">
        At an assumed {SIP_HEADLINE_RATE}% a year, it could grow to about <strong>{inrWords(r.futureValue)}</strong>.
      </p>
      <p className="mt-2 max-w-[62ch] text-muted">
        You would put in {formatInr(r.invested)} yourself, and the estimated gain is {formatInr(r.gains)}. This is an illustration at a steady rate, not a forecast:
        real returns go up and down, and can be negative.
      </p>
      <Link
        href={`/tools/sip-calculator?c=INR&monthly=${page.monthly}&rate=${SIP_HEADLINE_RATE}&years=${page.years}`}
        className="mt-5 inline-block rounded-md border border-line px-4 py-2.5 text-sm font-semibold hover:border-primary/50"
      >
        Try another amount or return
      </Link>

      <section aria-labelledby="rates" className="mt-10">
        <h2 id="rates" className="text-xl font-semibold">
          At other returns, over {page.years} years
        </h2>
        <table className="mt-4 w-full max-w-xl text-sm">
          <thead>
            <tr className="border-b border-line text-left text-muted">
              <th className="py-2 pr-4 font-medium">Return a year</th>
              <th className="py-2 pr-4 text-right font-medium">Could grow to</th>
              <th className="py-2 text-right font-medium">Estimated gain</th>
            </tr>
          </thead>
          <tbody>
            {page.byRate.map(({ rate, result }) => (
              <tr key={rate} className={`border-b border-line/60 ${rate === SIP_HEADLINE_RATE ? "font-semibold" : ""}`}>
                <td className="py-2 pr-4">{rate}%</td>
                <td className="py-2 pr-4 text-right tabular-nums">{formatInr(result.futureValue)}</td>
                <td className="py-2 text-right tabular-nums">{formatInr(result.gains)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section aria-labelledby="years" className="mt-10">
        <h2 id="years" className="text-xl font-semibold">
          {formatInr(page.monthly)} a month over other periods, at {SIP_HEADLINE_RATE}%
        </h2>
        <table className="mt-4 w-full max-w-xl text-sm">
          <thead>
            <tr className="border-b border-line text-left text-muted">
              <th className="py-2 pr-4 font-medium">Years</th>
              <th className="py-2 pr-4 text-right font-medium">You put in</th>
              <th className="py-2 text-right font-medium">Could grow to</th>
            </tr>
          </thead>
          <tbody>
            {page.byYears.map(({ years, result }) => (
              <tr key={years} className={`border-b border-line/60 ${years === page.years ? "font-semibold" : ""}`}>
                <td className="py-2 pr-4">{years}</td>
                <td className="py-2 pr-4 text-right tabular-nums">{formatInr(result.invested)}</td>
                <td className="py-2 text-right tabular-nums">{formatInr(result.futureValue)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <Faqs
        faqs={page.faqs}
        footnote="For planning only, not investment advice. FinTrack is not a licensed investment adviser (in India, not SEBI-registered). Mutual fund investments are subject to market risks."
      />
      <SignupBox
        heading="Find the money for your SIP"
        body="FinTrack shows where your money goes each month and tracks savings goals, so you can see what you can set aside. It is free to start."
      />
      <PillLinks heading="Similar SIPs" links={sipNeighbours(page).map((p) => ({ href: `/sip/${p.slug}`, label: `${formatInr(p.monthly)} for ${p.years} years` }))} />
      <p className="mt-6 text-sm">
        <Link href="/guides/sip-basics" className="text-primary hover:underline">
          How a monthly SIP works
        </Link>
      </p>
    </PublicPage>
  );
}
