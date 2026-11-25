import { createAdminClient } from "@/server/admin";
import type { UsageStore } from "./assistant";

export type Rpc = {
  rpc: (fn: string, args: Record<string, unknown>) => PromiseLike<{ data: unknown; error: { message: string } | null }>;
};

/**
 * The per-person usage store backed by ai_reserve_window_for / ai_settle_for (migration 21).
 *
 * Both functions are executable by the server's service role only. They take the person's id as an argument, so the SERVER
 * decides whose allowance is being used, and the status and token counts that settle a call are the ones the server read from
 * the model provider. A browser holding a person's own session can no longer reserve, settle, edit or delete a usage row
 * (it used to be able to settle its own call as an error and so ask for free without limit).
 *
 * With no service-role key configured, or before migration 21 exists, nothing is reserved and nothing is answered
 * (`not_ready`): the allowance fails closed.
 */
export function usageStoreFor(userId: string, rpc: Rpc | null = (createAdminClient() as unknown as Rpc | null)): UsageStore {
  return {
    async reserve(limits) {
      const plan = limits.plan;
      if (!rpc || !userId || !plan?.questionsPerWindow || !plan.windowHours) return { allowed: false, reason: "not_ready" };
      const { data, error } = await rpc.rpc("ai_reserve_window_for", {
        p_user: userId,
        p_per_minute: plan.perMinute ?? 10,
        p_window_hours: plan.windowHours,
        p_window_max: plan.questionsPerWindow,
        p_day_max: plan.questionsPerDay,
        p_day_start: plan.dayStart,
        p_tokens_per_month: plan.tokensPerMonth,
        p_month_start: plan.monthStart,
        p_kind: "chat",
        p_kind_day_max: null,
      });
      if (error || !data) return { allowed: false, reason: "not_ready" };
      const p = data as { allowed: boolean; id?: number; reason?: "plan_day" | "plan_month" | "plan_window" | "minute" | "kind_day"; retry_at?: string };
      if (p.allowed && p.id !== undefined) return { allowed: true, id: p.id };
      const reason = p.reason === "kind_day" || !p.reason ? "plan_day" : p.reason;
      return { allowed: false, reason, ...(p.retry_at ? { retryAt: new Date(p.retry_at).toISOString() } : {}) };
    },
    async settle(id, r) {
      if (!rpc || !userId) return;
      const args = {
        p_user: userId,
        p_id: id,
        p_status: r.status,
        p_provider: r.provider,
        p_model: r.model,
        p_prompt: r.promptTokens,
        p_completion: r.completionTokens,
        p_latency: r.latencyMs,
        p_error_kind: r.errorKind ?? null,
        p_attempts: r.attempts ?? 0,
        p_fallbacks: r.fallbacks ?? 0,
        p_rate_limited: r.rateLimited ?? 0,
      };
      // A reservation that is never settled stays "pending", and a pending row counts against the person's messages. So a
      // settle that fails (a dropped connection, a database blip) is tried once more rather than ignored.
      for (let attempt = 0; attempt < 2; attempt++) {
        try {
          const { error } = await rpc.rpc("ai_settle_for", args);
          if (!error) return;
        } catch {
          /* try once more */
        }
      }
      console.error(JSON.stringify({ event: "finn.settle.failed", status: r.status }));
    },
  };
}
