import type { Metadata } from "next";
import { FinnWorkspace } from "@/components/app/FinnWorkspace";
import { formatInstant } from "@/lib/format-prefs";
import { PageHeader } from "@/components/app/ui";
import { BRAND } from "@/config/brand";
import type { PlanId } from "@/config/plans";
import { MESSAGES } from "@/server/ai/assistant";
import { listChats, loadChat, loadQuota } from "@/server/ai/chats";
import { aiStatus } from "@/server/ai/config";
import { loadFacts } from "@/server/ai/facts";
import { loadFinnSettings } from "@/server/ai/finn-settings";
import { isPlatformOwner } from "@/server/platform-owner";
import { insightsFrom } from "@/server/ai/insights";
import { starters } from "@/server/ai/suggestions";
import { requireSpace } from "@/server/context";
import {
  resolveEntitlement,
  type EntitlementRow,
} from "@/server/payments/entitlements";

export const metadata: Metadata = { title: "Finn" };

const money = (v: string, cur: string) =>
  new Intl.NumberFormat(cur === "INR" ? "en-IN" : "en-US", {
    style: "currency",
    currency: cur,
    maximumFractionDigits: 0,
  }).format(Number(v));

export default async function AssistantPage({
  searchParams,
}: {
  searchParams: Promise<{ c?: string; first?: string }>;
}) {
  const sp = await searchParams;
  const ctx = await requireSpace();
  const status = aiStatus();
  const now = new Date();

  const { data: ent } = await ctx.supabase
    .from("entitlements")
    .select("plan,status,current_period_end")
    .maybeSingle();
  const plan: PlanId = resolveEntitlement(
    ent as EntitlementRow | null,
    now,
  ).plan;
  const [settings, chats, active, quota, exemption] = await Promise.all([
    loadFinnSettings(ctx),
    listChats(ctx.supabase),
    sp.c ? loadChat(ctx.supabase, sp.c) : Promise.resolve(null),
    loadQuota(ctx.supabase, plan, now, ctx.profile.timezone),
    ctx.supabase.from("finn_chat_quota_exemptions").select("user_id").eq("user_id", ctx.user.id).maybeSingle(),
  ]);

  // The starters and the snapshot come from the person's own records; if they cannot be read, the page still works.
  let facts: Awaited<ReturnType<typeof loadFacts>> | null = null;
  if (status.available && !active) {
    try {
      facts = await loadFacts(ctx);
    } catch {
      facts = null;
    }
  }
  const cur = ctx.space.currency;
  const nextBill = facts?.bills?.[0];
  const snapshot =
    facts?.pace && facts.history && facts.history.length > 0
      ? [
          {
            label: `Spent in ${facts.thisMonth.label}`,
            value: money(facts.thisMonth.spending, cur),
          },
          {
            label: "On pace to spend",
            value: money(facts.pace.projectedMonthEnd, cur),
          },
          nextBill
            ? {
                label: `Next: ${nextBill.name}`,
                value: `${money(nextBill.amount, cur)} on ${formatInstant(new Date(`${nextBill.due}T00:00:00Z`), "UTC")}`,
              }
            : { label: "Net worth", value: money(facts.netWorth, cur) },
        ]
      : [];
  const name = ctx.profile.display_name?.trim().split(/\s+/)[0] ?? null;
  return (
    <>
      <PageHeader
        title={`Ask ${BRAND.assistantName}`}
        description={sp.first === "1" ? "Tell Finn what you actually spent, for example: 120 on lunch. Check the account and confirm, then open your spending breakdown." : "Track spending, plan ahead, and understand your money."}
        action={
          isPlatformOwner(ctx.user)
            ? { href: "/app/finn-review", label: "Review queue" }
            : undefined
        }
      />
      <FinnWorkspace
        chats={chats}
        activeId={active?.id ?? null}
        initialTurns={active?.turns ?? []}
        quota={exemption.data ? null : quota}
        timeZone={ctx.profile.timezone}
        available={status.available}
        unavailableMessage={MESSAGES.disabled}
        name={name}
        starters={starters(facts, cur)}
        snapshot={snapshot}
        insights={facts ? insightsFrom(facts) : []}
        settings={settings}
        historyReady={quota !== null}
      />
    </>
  );
}
