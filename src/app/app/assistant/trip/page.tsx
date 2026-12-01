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
      <TripBudget currency={space.currency} initialTotal={(typeof budget === "string" ? tripBudgetAmount(budget) : undefined) ?? (space.currency === "INR" ? 5000 : 500)} />
    </div>
  );
}
