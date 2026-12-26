import Link from "next/link";
import { PublicPage } from "@/components/landing/PublicPage";
import { JsonLd } from "@/components/seo/JsonLd";
import { STATIC_PAGES, staticPageMetadata } from "@/config/seo";
import { breadcrumbData } from "@/config/structured-data";
import { formatInr } from "@/domain/calculators";
import { inrWords } from "@/content/money-words";
import { SIP_AMOUNTS, SIP_HEADLINE_RATE, SIP_PAGES, SIP_YEARS } from "@/content/sip-pages";

export const metadata = staticPageMetadata("sip");

export default function SipIndex() {
  return (
    <PublicPage width="max-w-3xl">
      <JsonLd data={breadcrumbData([{ name: "SIP returns", path: STATIC_PAGES.sip.path }])} />
      <h1 className="text-3xl font-semibold tracking-tight">What a monthly SIP could grow to</h1>
      <p className="mt-2 max-w-[62ch] text-muted">
        Monthly SIPs from ₹500 to ₹50,000 over 10, 15 and 20 years, at an assumed {SIP_HEADLINE_RATE}% a year. Real returns vary and can be negative. Open a
        figure for other returns, or use the{" "}
        <Link href="/tools/sip-calculator" className="text-primary hover:underline">
          SIP calculator
        </Link>
        .
      </p>
      <div className="mt-8 overflow-x-auto">
        <table className="w-full min-w-[26rem] text-sm">
          <thead>
            <tr className="border-b border-line text-left text-muted">
              <th className="py-2 pr-4 font-medium">A month</th>
              {SIP_YEARS.map((y) => (
                <th key={y} className="py-2 pr-4 text-right font-medium">
                  {y} years
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {SIP_AMOUNTS.map((a) => (
              <tr key={a} className="border-b border-line/60">
                <td className="py-2 pr-4">{formatInr(a)}</td>
                {SIP_YEARS.map((y) => {
                  const p = SIP_PAGES.find((x) => x.monthly === a && x.years === y)!;
                  return (
                    <td key={y} className="py-2 pr-4 text-right tabular-nums">
                      <Link href={`/sip/${p.slug}`} className="text-primary hover:underline">
                        {inrWords(p.result.futureValue)}
                      </Link>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-6 text-xs text-muted">For planning only, not investment advice. Mutual fund investments are subject to market risks.</p>
    </PublicPage>
  );
}
