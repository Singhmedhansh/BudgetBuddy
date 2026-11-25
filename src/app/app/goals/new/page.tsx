import type { Metadata } from "next";
import { GoalForm } from "@/components/app/planning-forms";
import { PageHeader } from "@/components/app/ui";
import { addDays } from "@/domain/recurrence";
import { tripBudgetAmount } from "@/domain/trip-budget";
import { requireSpace } from "@/server/context";
import { todayFor } from "@/server/planning";

export const metadata: Metadata = { title: "Create goal" };

export default async function NewGoalPage({ searchParams }: { searchParams: Promise<{ trip?: string; target?: string }> }) {
  const ctx = await requireSpace();
  const { trip, target } = await searchParams;
  const amount = ctx.space.currency === "INR" && typeof target === "string" ? tripBudgetAmount(target) : undefined;
  const preset = amount && typeof trip === "string" ? { name: trip.trim().slice(0, 60) || "Trip", target: String(amount) } : undefined;
  return (
    <div className="max-w-lg">
      <PageHeader back={{ href: "/app/goals" }} title="Create goal" />
      <GoalForm currency={ctx.space.currency} minDate={addDays(todayFor(ctx), 1)} preset={preset} />
    </div>
  );
}
