import { AI_ALLOWANCE, type PlanId } from "@/config/plans";
import type { requireSpace } from "@/server/context";
import { currentPlan } from "@/server/payments/plan";
import { periodStarts } from "./chats";

type Ctx = Awaited<ReturnType<typeof requireSpace>>;

/**
 * The person's plan and the allowance that goes with it, with the start of their day and month in their own time zone.
 * Anything unreadable counts as the Free plan. Used by the page, the streaming route and WhatsApp, so all three apply
 * exactly the same limits.
 */
export async function planLimitsFor(ctx: Pick<Ctx, "supabase" | "profile">) {
  const plan: PlanId = await currentPlan(ctx.supabase);
  const { dayStart, monthStart } = periodStarts(
    new Date(),
    ctx.profile.timezone,
  );
  const allowance = AI_ALLOWANCE[plan];
  return {
    plan,
    limits: {
      questionsPerDay: allowance.questionsPerDay,
      questionsPerWindow: allowance.questionsPerWindow,
      windowHours: allowance.windowHours,
      perMinute: allowance.perMinute,
      tokensPerMonth: allowance.tokensPerMonth,
      dayStart: dayStart.toISOString(),
      monthStart: monthStart.toISOString(),
    },
  };
}
