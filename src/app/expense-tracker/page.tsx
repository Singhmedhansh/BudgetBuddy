import type { Metadata } from "next";
import { FeaturePage } from "@/components/landing/FeaturePage";
import { staticPageMetadata } from "@/config/seo";
import { FEATURE_PAGES } from "@/content/features";

export const metadata: Metadata = staticPageMetadata("expenseTracker");

export default function ExpenseTrackerPage() {
  return <FeaturePage content={FEATURE_PAGES.expenseTracker} />;
}
