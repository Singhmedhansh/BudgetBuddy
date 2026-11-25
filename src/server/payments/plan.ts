import type { PlanId } from "@/config/plans";
import { resolveEntitlement, type EntitlementRow } from "./entitlements";

type Db = { from: (t: string) => { select: (c: string) => { maybeSingle: () => PromiseLike<{ data: unknown }> } } };

/**
 * The plan the signed-in person is entitled to RIGHT NOW, read on the server from their own entitlement row (users can read it
 * and cannot write it; only billing webhooks do). Anything missing, malformed or expired is Free, so a gap in billing data can never
 * unlock a One feature. This is the one lookup every server-side gate uses.
 */
export async function currentPlan(supabase: Db, now: Date = new Date()): Promise<PlanId> {
  const { data } = await supabase.from("entitlements").select("plan,status,current_period_end").maybeSingle();
  return resolveEntitlement(data as EntitlementRow | null, now).plan;
}
