import { TripBudget } from "@/components/app/TripBudget";
import { PageHeader } from "@/components/app/ui";
import { tripBudgetAmount } from "@/domain/trip-budget";
import { requireSpace } from "@/server/context";

export default async function TripPlannerPage({ searchParams }: { searchParams: Promise<{ budget?: string }> }) {
  const { space } = await requireSpace();
  const { budget } = await searchParams;
  return (
    <div className="max-w-xl">
      <PageHeader back={{ href: "/app/assistant" }} title="Trip budget" />
      {space.currency === "INR" ? <TripBudget initialTotal={(typeof budget === "string" ? tripBudgetAmount(budget) : undefined) ?? 5000} /> : <p>The trip planner is available in INR spaces.</p>}
    </div>
  );
}
