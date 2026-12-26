import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PublicPage } from "@/components/landing/PublicPage";
import { JsonLd } from "@/components/seo/JsonLd";
import { Crumbs, Faqs, PillLinks, SignupBox } from "@/components/seo-pages/Parts";
import { pageMetadata } from "@/config/seo";
import { breadcrumbData, faqStructuredData } from "@/config/structured-data";
import { formatInr } from "@/domain/calculators";
import { EMI_PAGES, emiNeighbours, emiPageBySlug } from "@/content/emi-pages";
import { inrWords } from "@/content/money-words";

export function generateStaticParams() {
  return EMI_PAGES.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const p = emiPageBySlug((await params).slug);
  if (!p) return {};
  return pageMetadata({ title: p.title, description: p.description, path: `/emi/${p.slug}`, absoluteTitle: true });
}

export default async function EmiPageView({ params }: { params: Promise<{ slug: string }> }) {
  const page = emiPageBySlug((await params).slug);
  if (!page) notFound();
  const path = `/emi/${page.slug}`;
  const r = page.result;
  const crumb = `${inrWords(page.amount)} ${page.loanName}`;

  return (
    <PublicPage width="max-w-3xl">
      <JsonLd data={faqStructuredData(path, page.faqs)} />
      <JsonLd data={breadcrumbData([{ name: "Loan EMIs", path: "/emi" }, { name: crumb, path }])} />
      <Crumbs trail={[{ name: "Loan EMIs", path: "/emi" }, { name: crumb }]} />
      <h1 className="mt-4 text-3xl font-semibold tracking-tight">{page.h1}</h1>
      <p className="mt-3 text-lg">
        At {page.rate}% a year over {page.years} years, the EMI is about <strong>{formatInr(r.emi)} a month</strong>.
      </p>
      <p className="mt-2 max-w-[62ch] text-muted">
        You would repay {formatInr(r.totalPaid)} in all, of which {formatInr(r.totalInterest)} is interest. {page.rate}% is an example rate, not an offer: your
        lender&rsquo;s rate decides the real EMI.
      </p>
      <Link
        href={`/tools/emi-calculator?c=INR&amount=${page.amount}&rate=${page.rate}&months=${page.years * 12}`}
        className="mt-5 inline-block rounded-md border border-line px-4 py-2.5 text-sm font-semibold hover:border-primary/50"
      >
        Try your own rate and tenure
      </Link>

      <section aria-labelledby="grid" className="mt-10">
        <h2 id="grid" className="text-xl font-semibold">
          EMI at other rates and tenures
        </h2>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[28rem] text-sm">
            <thead>
              <tr className="border-b border-line text-left text-muted">
                <th className="py-2 pr-3 font-medium">Rate a year</th>
                {page.tenures.map((t) => (
                  <th key={t} className="py-2 pr-3 text-right font-medium">
                    {t} {t === 1 ? "year" : "years"}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {page.rates.map((rate, i) => (
                <tr key={rate} className="border-b border-line/60">
                  <td className="py-2 pr-3">{rate}%</td>
                  {page.grid[i].map((v, j) => (
                    <td key={j} className={`py-2 pr-3 text-right tabular-nums ${rate === page.rate && page.tenures[j] === page.years ? "font-semibold" : ""}`}>
                      {formatInr(v)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 max-w-[65ch] text-sm text-muted">{page.note}</p>
      </section>

      <Faqs faqs={page.faqs} footnote="Estimates only, for planning. They leave out processing fees, insurance and prepayment charges, and a floating rate can change the EMI later." />
      <SignupBox
        heading="Keep your EMIs on track"
        body="FinTrack can email you before each EMI is due, and its payoff planner compares ways to clear your loans faster. It is free to start."
      />
      <PillLinks heading="Similar loans" links={emiNeighbours(page).map((p) => ({ href: `/emi/${p.slug}`, label: `${inrWords(p.amount)} ${p.loanName}: ${formatInr(p.result.emi)}` }))} />
    </PublicPage>
  );
}
