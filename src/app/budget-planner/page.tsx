import type { Metadata } from "next";
import { FeaturePage } from "@/components/landing/FeaturePage";
import { staticPageMetadata } from "@/config/seo";
import { FEATURE_PAGES } from "@/content/features";

export const metadata: Metadata = staticPageMetadata("budgetPlanner");

export default function BudgetPlannerPage() {
  return <FeaturePage content={FEATURE_PAGES.budgetPlanner} />;
}
