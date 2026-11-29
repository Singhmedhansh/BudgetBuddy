import type { Metadata } from "next";
import { FeaturePage } from "@/components/landing/FeaturePage";
import { staticPageMetadata } from "@/config/seo";
import { FEATURE_PAGES } from "@/content/features";

export const metadata: Metadata = staticPageMetadata("statementImport");

export default function BankStatementImportPage() {
  return <FeaturePage content={FEATURE_PAGES.statementImport} />;
}
