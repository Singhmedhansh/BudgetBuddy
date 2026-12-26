import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Inline } from "@/components/help/RichText";
import { PublicPage } from "@/components/landing/PublicPage";
import { JsonLd } from "@/components/seo/JsonLd";
import { pageMetadata } from "@/config/seo";
import { breadcrumbData, faqStructuredData } from "@/config/structured-data";
import { NEW_REGIME, formatInr } from "@/domain/calculators";
import { SALARY_PAGES, salaryNeighbours, salaryPageBySlug } from "@/content/salary-pages";

export function generateStaticParams() {
  return SALARY_PAGES.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const p = salaryPageBySlug((await params).slug);
  if (!p) return {};
  return pageMetadata({ title: p.title, description: p.description, path: `/salary/${p.slug}`, absoluteTitle: true });
}

export default async function SalaryPageView({ params }: { params: Promise<{ slug: string }> }) {
  const page = salaryPageBySlug((await params).slug);
  if (!page) notFound();
  const r = page.result;
  const path = `/salary/${page.slug}`;
  const rows: [string, string][] = [
    ["CTC", formatInr(page.ctc)],
    ["Employer PF (inside CTC, not paid to you)", `− ${formatInr(r.employerPf)}`],
    ["Gross salary", formatInr(r.gross)],
    ["Your PF", `− ${formatInr(r.employeePf)}`],
    ["Income tax", r.incomeTax ? `− ${formatInr(r.incomeTax)}` : "₹0"],
    ["Health and education cess (4%)", r.cess ? `− ${formatInr(r.cess)}` : "₹0"],
    ["Professional tax", `− ${formatInr(r.professionalTax)}`],
    ["In-hand pay for the year", formatInr(r.inHandYearly)],
  ];
  const near = salaryNeighbours(page.lpa);

  return (
    <PublicPage width="max-w-3xl">
      <JsonLd data={faqStructuredData(path, page.faqs)} />
      <JsonLd
        data={breadcrumbData([
          { name: "In-hand salary by CTC", path: "/salary" },
          { name: `${page.lpa} LPA`, path },
        ])}
      />
      <nav aria-label="Breadcrumb" className="text-sm text-muted">
        <ol className="flex flex-wrap items-center gap-1.5">
          <li>
            <Link href="/salary" className="hover:text-fg">
              In-hand salary by CTC
            </Link>
          </li>
          <li aria-hidden>/</li>
          <li aria-current="page">{page.lpa} LPA</li>
        </ol>
      </nav>
      <h1 className="mt-4 text-3xl font-semibold tracking-tight">{page.h1}</h1>
      <p className="mt-3 text-lg">
        On a CTC of ₹{page.lpa} lakh, you take home about <strong>{formatInr(r.inHandMonthly)} a month</strong> under the new tax regime in {NEW_REGIME.year}.
      </p>
      <p className="mt-2 max-w-[62ch] text-muted">
        That assumes basic pay at 50% of CTC, PF of 12% of basic from you and your employer, and ₹2,500 a year of professional tax. If your employer caps PF at
        ₹1,800 a month, it is about {formatInr(page.capped.inHandMonthly)} a month.
      </p>

      <section aria-labelledby="breakdown" className="mt-10">
        <h2 id="breakdown" className="text-xl font-semibold">
          Where the money goes
        </h2>
        <table className="mt-4 w-full max-w-xl text-sm">
          <tbody>
            {rows.map(([label, value], i) => (
              <tr key={label} className={i === rows.length - 1 ? "border-t border-line font-semibold" : ""}>
                <td className="py-1.5 pr-4">{label}</td>
                <td className="py-1.5 text-right tabular-nums">{value}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="mt-3 text-sm text-muted">
          Taxable income is {formatInr(r.taxable)}, after the ₹75,000 standard deduction.{" "}
          {r.totalTax === 0 ? "That is within the ₹12 lakh limit of the section 87A rebate, so income tax is nil." : null}
        </p>
        <Link
          href={`/tools/in-hand-salary-calculator?ctc=${page.ctc}`}
          className="mt-5 inline-block rounded-md border border-line px-4 py-2.5 text-sm font-semibold hover:border-primary/50"
        >
          Change basic pay, PF or professional tax
        </Link>
      </section>

      <section aria-labelledby="plan" className="mt-12">
        <h2 id="plan" className="text-xl font-semibold">
          A 50/30/20 plan for {formatInr(r.inHandMonthly)} a month
        </h2>
        <ul className="mt-4 space-y-1.5 text-[0.95rem]">
          <li>
            <strong>Needs:</strong> {formatInr(page.split.needs)} for rent, food, travel and bills.
          </li>
          <li>
            <strong>Wants:</strong> {formatInr(page.split.wants)} for eating out, shopping and trips.
          </li>
          <li>
            <strong>Savings:</strong> {formatInr(page.split.savings)} for an emergency fund, SIPs and goals.
          </li>
        </ul>
      </section>

      <section aria-labelledby="faq" className="mt-12">
        <h2 id="faq" className="text-xl font-semibold">
          Questions
        </h2>
        <dl className="mt-4 space-y-5 text-[0.95rem] leading-relaxed">
          {page.faqs.map((f) => (
            <div key={f.q} className="max-w-[65ch]">
              <dt className="font-semibold">{f.q}</dt>
              <dd className="mt-1 text-muted">
                <Inline text={f.a} />
              </dd>
            </div>
          ))}
        </dl>
        <p className="mt-6 max-w-[65ch] text-xs text-muted">
          This is an estimate. It leaves out bonuses, gratuity, employer NPS, surcharge and the old regime&rsquo;s deductions. Your payslip is the final word.
        </p>
      </section>

      <div className="mt-12 rounded-lg border border-line bg-sunken p-5">
        <p className="font-semibold">Track where your salary goes</p>
        <p className="mt-1 max-w-[60ch] text-sm text-muted">
          FinTrack records spending when you type it in plain words, imports bank statements and warns you before a budget goes over. It is free to start.
        </p>
        <Link href="/signup" className="mt-4 inline-block rounded-md bg-primary px-4 py-2.5 text-sm font-semibold text-primary-fg hover:bg-primary-hover">
          Create a free account
        </Link>
      </div>

      <section aria-labelledby="near" className="mt-12">
        <h2 id="near" className="font-semibold">
          Nearby salaries
        </h2>
        <ul className="mt-3 flex flex-wrap gap-2 text-sm">
          {near.map((p) => (
            <li key={p.slug}>
              <Link href={`/salary/${p.slug}`} className="inline-block rounded-full border border-line px-3 py-1.5 hover:border-primary/50">
                {p.lpa} LPA: {formatInr(p.result.inHandMonthly)} a month
              </Link>
            </li>
          ))}
        </ul>
        <p className="mt-4 text-sm">
          <Link href="/salary" className="text-primary hover:underline">
            Every CTC from 3 to 50 LPA
          </Link>{" "}
          ·{" "}
          <Link href="/guides/ctc-vs-in-hand-salary" className="text-primary hover:underline">
            Why in-hand pay is lower than CTC
          </Link>
        </p>
      </section>
    </PublicPage>
  );
}
