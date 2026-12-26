import Link from "next/link";
import { PublicPage } from "@/components/landing/PublicPage";
import { JsonLd } from "@/components/seo/JsonLd";
import { STATIC_PAGES, staticPageMetadata } from "@/config/seo";
import { breadcrumbData } from "@/config/structured-data";
import { NEW_REGIME, formatInr } from "@/domain/calculators";
import { SALARY_PAGES } from "@/content/salary-pages";

export const metadata = staticPageMetadata("salary");

export default function SalaryIndex() {
  return (
    <PublicPage width="max-w-3xl">
      <JsonLd data={breadcrumbData([{ name: "In-hand salary by CTC", path: STATIC_PAGES.salary.path }])} />
      <h1 className="text-3xl font-semibold tracking-tight">In-hand salary for every CTC</h1>
      <p className="mt-2 max-w-[62ch] text-muted">
        Monthly take-home pay and yearly tax for CTCs from ₹3 lakh to ₹50 lakh, under the new tax regime in {NEW_REGIME.year}. Each assumes basic pay at 50%
        of CTC, full PF and ₹2,500 of professional tax. Open a row for the full breakdown.
      </p>
      <table className="mt-8 w-full text-sm">
        <thead>
          <tr className="border-b border-line text-left text-muted">
            <th className="py-2 pr-4 font-medium">CTC</th>
            <th className="py-2 pr-4 text-right font-medium">In-hand a month</th>
            <th className="py-2 text-right font-medium">Tax a year</th>
          </tr>
        </thead>
        <tbody>
          {SALARY_PAGES.map((p) => (
            <tr key={p.slug} className="border-b border-line/60">
              <td className="py-2 pr-4">
                <Link href={`/salary/${p.slug}`} className="text-primary hover:underline">
                  {p.lpa} LPA
                </Link>
              </td>
              <td className="py-2 pr-4 text-right tabular-nums">{formatInr(p.result.inHandMonthly)}</td>
              <td className="py-2 text-right tabular-nums">{formatInr(p.result.totalTax)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-6 text-sm">
        Your own figures:{" "}
        <Link href="/tools/in-hand-salary-calculator" className="text-primary hover:underline">
          in-hand salary calculator
        </Link>
        .
      </p>
    </PublicPage>
  );
}
