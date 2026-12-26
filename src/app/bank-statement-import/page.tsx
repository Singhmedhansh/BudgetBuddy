import type { Metadata } from "next";
import Link from "next/link";
import { FeaturePage } from "@/components/landing/FeaturePage";
import { staticPageMetadata } from "@/config/seo";
import { BANK_PAGES } from "@/content/bank-pages";
import { FEATURE_PAGES } from "@/content/features";

export const metadata: Metadata = staticPageMetadata("statementImport");

export default function BankStatementImportPage() {
  return (
    <FeaturePage content={FEATURE_PAGES.statementImport}>
      <section aria-labelledby="banks" className="mt-10">
        <h2 id="banks" className="mb-3 text-lg font-semibold">
          Guides by bank
        </h2>
        <ul className="flex flex-wrap gap-2 text-sm">
          {BANK_PAGES.map((b) => (
            <li key={b.slug}>
              <Link href={`/bank-statement-import/${b.slug}`} className="inline-block rounded-full border border-line px-3 py-1.5 hover:border-primary/50">
                {b.bank}
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </FeaturePage>
  );
}
