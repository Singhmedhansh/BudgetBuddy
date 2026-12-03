import { billingEnabled } from "@/server/payments/config";
import { planIncludes, type PlanId } from "@/config/plans";
import { forecast } from "@/domain/forecast";
import { spendingByCategory } from "@/domain/ledger";
import { formatMoney } from "@/domain/money";
import { localDate, monthRange, startOfLocalDay } from "@/domain/period";
import { addDays } from "@/domain/recurrence";
import type { requireSpace } from "@/server/context";
import { forecastBasis } from "@/server/forecast";
import { calendarEvents } from "@/server/planning";
import { listAccounts, listBudgets, listCategories, listTransactions, postingsInRange } from "@/server/queries";
import { isLiability } from "@/server/types";
import type { AssistantOutcome } from "./assistant";
import { proposeAction, proposeFollowUp } from "./finn-actions";
import type { FinnIntent, Period } from "./intent";

type Ctx = Awaited<ReturnType<typeof requireSpace>>;
type Reply = Extract<AssistantOutcome, { ok: true }>;

export async function draftForIntent(
  intent: FinnIntent,
  question: string,
  history: { role: "user" | "assistant"; content: string }[],
  ctx: Ctx,
) {
  if (intent.kind === "draft_transaction" || (intent.kind === "answer" && intent.allowDraftFollowUp)) {
    return (await proposeAction(question, ctx)) ?? (await proposeFollowUp(question, history, ctx));
  }
  return null;
}

const reply = (answer: string, source: Reply["source"] = "figures"): Reply => ({ ok: true, verified: true, source, answer });

function spendingRange(period: Period, timezone: string, now: Date) {
  const today = localDate(now, timezone);
  if (period.kind === "dates") {
    const fromDate = new Date(`${period.from}T00:00:00Z`);
    const endDate = new Date(`${period.through}T00:00:00Z`);
    const days = (endDate.getTime() - fromDate.getTime()) / 86_400_000;
    if (!Number.isFinite(days) || days < 0 || days > 365 || fromDate.toISOString().slice(0, 10) !== period.from || endDate.toISOString().slice(0, 10) !== period.through) return null;
    const local = (date: Date, offset = 0) => startOfLocalDay(date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate() + offset, timezone);
    if (fromDate.getUTCFullYear() < 1900 || local(fromDate) > now) return null;
    return { from: local(fromDate), to: local(endDate, 1), fromDay: period.from, toDay: period.through, label: `${period.from} to ${period.through}` };
  }
  const start = period.kind === "relative"
    ? new Date(Date.UTC(today.year, today.month - 1 + period.offset, 1))
    : new Date(Date.UTC(period.year ?? today.year - Number(period.month > today.month), period.month - 1, 1));
  const year = start.getUTCFullYear();
  if (year < 1900 || year > today.year || (year === today.year && start.getUTCMonth() >= today.month)) return null;
  const month = start.getUTCMonth() + 1;
  return { ...monthRange(year, month, timezone), fromDay: start.toISOString().slice(0, 10), toDay: new Date(Date.UTC(year, month, 0)).toISOString().slice(0, 10), label: start.toLocaleDateString("en-IN", { month: "long", year: "numeric", timeZone: "UTC" }) };
}

export async function runFinnTool(intent: FinnIntent, ctx: Ctx, plan: PlanId, now = new Date()): Promise<Reply | null> {
  const currency = ctx.space.currency;
  if (intent.kind === "get_transactions") {
    const rows = await listTransactions(ctx, { limit: 10 });
    const lines = rows.map((row) => {
      const date = localDate(new Date(row.occurred_at), ctx.profile.timezone);
      const day = `${date.year}-${String(date.month).padStart(2, "0")}-${String(date.day).padStart(2, "0")}`;
      return `- ${day}: ${row.type}, ${formatMoney(row.amount, row.currency)}${row.categoryName ? `, ${row.categoryName}` : ""}${row.description ? `, ${row.description}` : ""}${row.merchant ? `, merchant: ${row.merchant}` : ""}${row.accountNames.length ? ` (${row.accountNames.join(", ")})` : ""}`;
    });
    return reply(lines.length ? ["Your 10 most recent recorded transactions (or fewer):", ...lines].join("\n") : "There are no recorded transactions in this space.");
  }
  if (intent.kind === "get_spending") {
    const timezone = ctx.profile.timezone;
    const range = spendingRange(intent.period, timezone, now);
    const compare = intent.compare && spendingRange(intent.compare, timezone, now);
    if (!range || (intent.compare && !compare)) return reply("Choose a current or past month, or a valid date range of up to a year.", "general");
    const { fromDay, toDay, label } = range;
    const normalize = (name: string) => name.trim().toLowerCase();
    const accounts = intent.account ? (await listAccounts(ctx, true)).filter((account) => normalize(account.name) === normalize(intent.account!)) : [];
    if (intent.account && accounts.length !== 1) return reply(`Which account should I use for ${intent.account}? Use its exact name in FinTrack.`, "general");
    const account = accounts[0];
    if (account && account.currency !== currency) return reply("Account spending is only available for accounts in the space currency.", "general");
    const aggregate = async ({ from, to }: typeof range) => {
      const { kinds, postings } = await postingsInRange(ctx, from, to);
      const scoped = account ? postings.filter((posting) => posting.entries.some((entry) => entry.accountId === account.id)) : postings;
      return spendingByCategory([...kinds].map(([id, kind]) => ({ id, kind, currency })), scoped, from, to);
    };
    const [totals, categories, compared] = await Promise.all([aggregate(range), listCategories(ctx, "expense"), compare ? aggregate(compare) : null]);
    const selected = intent.categories.map((name) => {
      const key = normalize(name);
      return categories.find((category) => normalize(category.name) === key) ??
        (key === "travel" ? categories.find((category) => normalize(category.name) === "transport") : undefined);
    });
    const missing = intent.categories.filter((_, i) => !selected[i]);
    if (missing.length) return reply(`I couldn't match these spending categories: ${missing.join(", ")}. Which categories should I use?`, "general");
    const named = new Map(categories.map(({ id, name }) => [id, name]));
    const ids = [...new Set(selected.flatMap((category) => category ? [category.id] : []))];
    const amounts = ids.length ? ids.map((id) => [id, totals.get(id) ?? 0] as const) : [...totals];
    const selectedTotal = amounts.reduce((sum, [, amount]) => sum + amount, 0);
    const showFullTotal = intent.breakdown || !ids.length;
    const total = showFullTotal ? [...totals.values()].reduce((sum, amount) => sum + amount, 0) : selectedTotal;
    const details = intent.breakdown || ids.length ? amounts.sort((a, b) => b[1] - a[1]).slice(0, 12).map(([id, amount]) => `- ${named.get(id) ?? "Archived category"}: ${formatMoney(amount, currency)}`) : [];
    if (compare && compared) {
      const earlier = (showFullTotal ? [...compared.values()] : ids.map((id) => compared.get(id) ?? 0)).reduce((sum, amount) => sum + amount, 0);
      details.push(`${compare.label}: **${formatMoney(earlier, currency)}**. Difference: **${formatMoney(total - earlier, currency)}**.`);
    }
    const ledgerParams = new URLSearchParams({ from: fromDay, to: toDay, spending: "1" });
    if (account) ledgerParams.set("account", account.id);
    if (!showFullTotal && ids.length === 1) ledgerParams.set("cat", ids[0]);
    if (!showFullTotal && ids.length > 1) ledgerParams.set("cats", ids.join(","));
    return {
      ...reply([`Recorded spending for ${label}${account ? ` from ${account.name}` : ""}${showFullTotal ? "" : " in the selected categories"} was **${formatMoney(total, currency)}**.`, ...details].join("\n\n")),
      visuals: [{ type: "link", title: `Transactions for ${label}`, body: `${fromDay} to ${toDay}`, cta: "View transactions", href: `/app/transactions?${ledgerParams}` }],
    };
  }
  if (intent.kind === "get_upcoming") {
    const day = localDate(now, ctx.profile.timezone);
    const from = new Date(Date.UTC(day.year, day.month - 1, day.day)).toISOString().slice(0, 10);
    const events = await calendarEvents(ctx, from, addDays(from, intent.days - 1));
    const matches = events.filter((event) => event.nature === "scheduled" && intent.kinds.some((kind) => kind === event.kind));
    const lines = matches.slice(0, 15).map((event) => `- ${event.date} · ${event.title}${event.amount === null ? "" : ` · ${formatMoney(event.amount, currency)}`}`);
    return reply(lines.length ? [`${matches.length} scheduled items over ${intent.days} days, including today.`, ...lines, ...(matches.length > lines.length ? ["See the calendar for the remaining items."] : [])].join("\n\n") : `No matching scheduled items over ${intent.days} days, including today.`);
  }
  if (intent.kind === "get_budgets") {
    const budgets = await listBudgets(ctx);
    const lines = budgets.flatMap((budget) => budget.lines.map(({ categoryName, status }) => `- ${budget.name} · ${categoryName}: ${formatMoney(Math.abs(status.remaining), currency)} ${status.remaining < 0 ? "over budget" : "remaining"}`));
    return reply(lines.length ? [`Current budget status`, ...lines.slice(0, 15), ...(lines.length > 15 ? ["See Budgets for the remaining categories."] : [])].join("\n\n") : "There are no category budgets set up in this space.");
  }
  if (intent.kind === "get_balances") {
    const accounts = await listAccounts(ctx);
    if (!accounts.length) return reply("There are no active accounts in this space.");
    const held = new Map<string, number>();
    const lines = accounts.map((account) => {
      const liability = isLiability(account.type);
      if (!liability) held.set(account.currency, (held.get(account.currency) ?? 0) + account.balance);
      return `- ${account.name}: ${formatMoney(account.balance, account.currency)}${liability ? " owed" : ""}`;
    });
    const totals = [...held].map(([code, amount]) => formatMoney(amount, code));
    return reply([...(totals.length ? [`Asset balances total **${totals.join(" + ")}**.`] : []), ...lines].join("\n\n"));
  }
  if (intent.kind === "clarify") return reply(intent.message, "general");
  if (intent.kind === "simulate_cash_flow") {
    if (!planIncludes(plan, "forecast")) return reply(billingEnabled() ? "Cash-flow projections using your records are available in FinTrack One." : "Cash-flow projections are not available yet.", "general");
    const accounts = await listAccounts(ctx);
    if (accounts.some((account) => ["savings", "current", "cash", "wallet"].includes(account.type) && account.currency !== currency)) {
      return reply("A combined cash-flow projection requires spendable accounts in the same currency as this space.", "general");
    }
    const basis = await forecastBasis(ctx, intent.days);
    const input = { today: basis.today, days: intent.days, startBalance: basis.startBalance, events: basis.events, dailySpend: basis.dailySpend };
    const baseline = forecast(input);
    const normalize = (name: string) => name.toLowerCase().trim().replace(/[’']/g, "");
    const edits = new Map<number, string | null>();
    const assumptions: string[] = [];
    for (const change of intent.scheduleChanges ?? []) {
      const name = normalize(change.name);
      const matches = basis.events.map((event, index) => ({ event, index }))
        .filter(({ event }) => event.nature === "scheduled" && normalize(event.label) === name)
        .sort((a, b) => a.event.date.localeCompare(b.event.date));
      const [next, second] = matches;
      if (!next) return reply(`I couldn't find an unpaid scheduled item named ${change.name} in this projection. What name appears in FinTrack?`, "general");
      if (next.event.date === second?.event.date || new Set(matches.map(({ event }) => event.scheduleId)).size > 1) {
        return reply(`More than one scheduled item is named ${change.name}. Give the items distinct names in FinTrack so I can tell them apart.`, "general");
      }
      const effectiveDate = next.event.date <= basis.today ? addDays(basis.today, 1) : next.event.date;
      const date = change.delayDays === null ? null : addDays(effectiveDate, change.delayDays);
      edits.set(next.index, date);
      assumptions.push(date ? `${next.event.label} moves from ${effectiveDate} to ${date}.` : `${next.event.label} due ${effectiveDate} is excluded.`);
    }
    const events = basis.events.flatMap((event, index) => {
      const date = edits.get(index);
      return date === null ? [] : [date ? { ...event, date } : event];
    });
    const scenario = forecast({ ...input, events, spendChangePct: intent.spendingChange });
    const firstShortfall = scenario.points.find(({ date }) => date === scenario.firstNegative);
    const shortfall = firstShortfall ? `The first projected shortfall is **${firstShortfall.date}**, with a balance of **${formatMoney(firstShortfall.balance, currency)}**.` : "No shortfall is projected in this period.";
    if (intent.spendingChange) assumptions.push(`Everyday spending changes by ${intent.spendingChange}%.`);
    return reply(`Over ${intent.days} days, your projected ending balance is **${formatMoney(scenario.endBalance, currency)}**, compared with **${formatMoney(baseline.endBalance, currency)}** in the baseline forecast. ${shortfall}\n\n${assumptions.join(" ")}`);
  }
  return null;
}
