import Link from "next/link";
import { PublicPage } from "@/components/landing/PublicPage";
import { JsonLd } from "@/components/seo/JsonLd";
import { STATIC_PAGES, staticPageMetadata } from "@/config/seo";
import { breadcrumbData } from "@/config/structured-data";
import { formatInr } from "@/domain/calculators";
import { EMI_PAGES, LOANS } from "@/content/emi-pages";
import { inrWords } from "@/content/money-words";

export const metadata = staticPageMetadata("emi");

export default function EmiIndex() {
  return (
    <PublicPage width="max-w-3xl">
      <JsonLd data={breadcrumbData([{ name: "Loan EMIs", path: STATIC_PAGES.emi.path }])} />
      <h1 className="text-3xl font-semibold tracking-tight">Loan EMIs by amount</h1>
      <p className="mt-2 max-w-[62ch] text-muted">
        Monthly EMIs for common personal, home, car and education loans, at an example rate for each. Open a loan for EMIs at other rates and tenures, or use the{" "}
        <Link href="/tools/emi-calculator" className="text-primary hover:underline">
          EMI calculator
        </Link>{" "}
        with your own figures.
      </p>
      {LOANS.map((spec) => (
        <section key={spec.kind} className="mt-10">
          <h2 className="text-xl font-semibold capitalize">{spec.name}s</h2>
          <p className="mt-1 text-sm text-muted">
            At {spec.rate}% a year over {spec.years} years.
          </p>
          <table className="mt-3 w-full text-sm">
            <tbody>
              {EMI_PAGES.filter((p) => p.kind === spec.kind).map((p) => (
                <tr key={p.slug} className="border-b border-line/60">
                  <td className="py-2 pr-4">
                    <Link href={`/emi/${p.slug}`} className="text-primary hover:underline">
                      {inrWords(p.amount)}
                    </Link>
                  </td>
                  <td className="py-2 text-right tabular-nums">{formatInr(p.result.emi)} a month</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ))}
    </PublicPage>
  );
}
