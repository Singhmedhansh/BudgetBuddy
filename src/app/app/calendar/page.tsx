import type { Metadata } from "next";
import Link from "next/link";
import { formatDay, Money, PageHeader } from "@/components/app/ui";
import { localDate, monthRange } from "@/domain/period";
import { pageTransactions, type TxnListItem } from "@/server/queries";
import { daysInMonth } from "@/domain/recurrence";
import { requireSpace } from "@/server/context";
import { calendarEvents, todayFor, type CalendarEvent } from "@/server/planning";

export const metadata: Metadata = { title: "Calendar" };

const KIND_LABEL = { bill: "Bill", subscription: "Subscription", income: "Income", goal: "Goal", debt: "Debt payment" } as const;
const NATURE = {
  actual: { label: "Done", tone: "text-pos-text" },
  scheduled: { label: "Scheduled", tone: "text-muted" },
  estimate: { label: "Estimate from your terms", tone: "text-info-text" },
} as const;

function monthOf(param: string | undefined, today: string) {
  const m = /^(\d{4})-(\d{2})$/.exec(param ?? "");
  const [y, mo] = m && Number(m[2]) >= 1 && Number(m[2]) <= 12 ? [Number(m[1]), Number(m[2])] : today.split("-").slice(0, 2).map(Number);
  return { y, m: mo };
}
const shift = (y: number, m: number, by: number) => {
  const t = y * 12 + (m - 1) + by;
  return { y: Math.floor(t / 12), m: (t % 12) + 1 };
};
const key = (y: number, m: number) => `${y}-${String(m).padStart(2, "0")}`;

function spendingSummary(rows: TxnListItem[]) {
  const spending = new Map<string, { name: string; currency: string; amount: number }>();
  for (const row of rows) {
    if (!row.expenseAmount) continue;
    const name = row.categoryName ?? "Other";
    const bucket = `${row.currency}:${name}`;
    spending.set(bucket, { name, currency: row.currency, amount: (spending.get(bucket)?.amount ?? 0) + row.expenseAmount });
  }
  return [...spending.values()].sort((a, b) => Math.abs(b.amount) - Math.abs(a.amount));
}

export default async function CalendarPage({ searchParams }: { searchParams: Promise<{ m?: string; day?: string }> }) {
  const ctx = await requireSpace();
  const today = todayFor(ctx);
  const params = await searchParams;
  const { y, m } = monthOf(params.m, today);
  const from = `${key(y, m)}-01`;
  const to = `${key(y, m)}-${String(daysInMonth(y, m)).padStart(2, "0")}`;
  const bounds = monthRange(y, m, ctx.profile.timezone);
  const pageSize = 250;
  const [events, first] = await Promise.all([
    calendarEvents(ctx, from, to),
    pageTransactions(ctx, { ...bounds, pageSize }),
  ]);
  const rest = await Promise.all(Array.from({ length: Math.max(0, Math.ceil(first.total / pageSize) - 1) }, (_, index) =>
    pageTransactions(ctx, { ...bounds, pageSize, page: index + 2 }),
  ));
  const recorded = new Map<string, TxnListItem[]>();
  for (const row of [first, ...rest].flatMap(({ rows }) => rows)) {
    if (row.status !== "posted" || row.reversed || row.reversal_of || row.type === "adjustment") continue;
    const day = localDate(new Date(row.occurred_at), ctx.profile.timezone);
    const date = `${key(day.year, day.month)}-${String(day.day).padStart(2, "0")}`;
    const list = recorded.get(date) ?? [];
    list.push(row);
    recorded.set(date, list);
  }
  const dates = Array.from({ length: daysInMonth(y, m) }, (_, index) => `${key(y, m)}-${String(index + 1).padStart(2, "0")}`);
  const selected = dates.find((date) => date === params.day) ?? (dates.includes(today) ? today : dates[0]);
  const sundayFirst = ctx.profile.country === "US";
  const week = sundayFirst ? ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] : ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  const offset = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + (sundayFirst ? 0 : 6)) % 7;
  const dayRows = recorded.get(selected) ?? [];
  const daySpending = spendingSummary(dayRows);
  const prev = shift(y, m, -1);
  const next = shift(y, m, 1);
  const label = new Intl.DateTimeFormat("en-IN", { timeZone: "UTC", month: "long", year: "numeric" }).format(new Date(Date.UTC(y, m - 1, 1)));

  const byDay = new Map<string, CalendarEvent[]>();
  for (const e of events) byDay.set(e.date, [...(byDay.get(e.date) ?? []), e]);

  return (
    <>
      <PageHeader title="Calendar" description="See what you spent and received each day, alongside upcoming bills and other scheduled items." help={{ slug: "financial-calendar", label: "reading the calendar" }} />
      <div className="mb-6 flex items-center justify-between">
        <Link href={`/app/calendar?m=${key(prev.y, prev.m)}`} className="rounded-md border border-line-strong bg-surface px-3 py-1.5 text-sm hover:border-primary" aria-label="Previous month">
          Previous
        </Link>
        <h2 className="font-semibold">{label}</h2>
        <Link href={`/app/calendar?m=${key(next.y, next.m)}`} className="rounded-md border border-line-strong bg-surface px-3 py-1.5 text-sm hover:border-primary" aria-label="Next month">
          Next
        </Link>
      </div>

      <div aria-label={`Calendar for ${label}`} className="overflow-hidden rounded-2xl border border-line bg-surface">
        <div className="grid grid-cols-7 bg-sunken text-center text-xs font-semibold text-muted">
          {week.map((day) => <div key={day} className="py-2">{day}</div>)}
        </div>
        <div className="grid grid-cols-7 gap-px bg-line">
          {Array.from({ length: offset }, (_, index) => <div key={index} className="bg-sunken" />)}
          {dates.map((date, index) => {
            const rows = recorded.get(date) ?? [];
            const summaries = spendingSummary(rows);
            const planned = byDay.get(date)?.length ?? 0;
            return (
              <Link key={date} href={`/app/calendar?m=${key(y, m)}&day=${date}#calendar-day`} aria-current={date === selected ? "date" : undefined}
                aria-label={`${formatDay(date)}, ${rows.length} recorded, ${planned} calendar items`}
                className={`min-w-0 p-1.5 text-xs hover:bg-sage/40 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary sm:min-h-28 sm:p-2.5 ${date === selected ? "bg-sage/50" : "bg-surface"}`}>
                <span className={`inline-grid size-6 place-items-center rounded-full font-semibold ${date === today ? "bg-primary text-primary-fg" : ""}`}>{index + 1}</span>
                <div className="mt-1.5 hidden space-y-1 sm:block">
                  {summaries.slice(0, 2).map(({ name, currency, amount }) => <div key={`${currency}:${name}`} className="rounded-md bg-sunken px-1.5 py-1">
                    <span className="block truncate text-muted">{name}</span><Money minor={amount} currency={currency} />
                  </div>)}
                  {summaries.length > 2 ? <p className="text-muted">+{summaries.length - 2} categories</p> : null}
                  {rows.length && !summaries.length ? <p className="text-primary">{rows.length} recorded</p> : null}
                  {planned ? <p className="text-muted">{planned} calendar {planned === 1 ? "item" : "items"}</p> : null}
                </div>
                {rows.length || planned ? <span aria-hidden className="mt-1 block size-1.5 rounded-full bg-primary sm:hidden" /> : null}
              </Link>
            );
          })}
        </div>
      </div>
      <section id="calendar-day" className="mt-6 scroll-mt-24 rounded-2xl border border-line bg-surface p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-lg font-semibold">{formatDay(selected)}</h2>
          <Link href={`/app/transactions?from=${selected}&to=${selected}`} className="text-sm text-primary hover:underline">View transactions</Link>
        </div>
        {daySpending.length ? (
          <ul aria-label="Spending by category" className="mt-4 flex flex-wrap gap-2">
            {daySpending.map(({ name, currency, amount }) => (
              <li key={`${currency}:${name}`} className="rounded-lg bg-sunken px-3 py-2 text-sm">
                <span className="mr-2 text-muted">{name}</span><Money minor={amount} currency={currency} />
              </li>
            ))}
          </ul>
        ) : null}
        <h3 className="mb-2 mt-4 text-sm font-semibold">Recorded transactions</h3>
        {dayRows.length ? <ul className="divide-y divide-line">
          {dayRows.map((row) => <li key={row.id} className="flex justify-between gap-3 py-2 text-sm">
            <div><p className="font-medium">{row.merchant || row.description || row.categoryName || row.type}</p><p className="text-xs text-muted">{[row.categoryName, ...row.accountNames].filter(Boolean).join(" · ")}</p></div>
            <div className="shrink-0 text-right"><Money minor={Number(row.amount)} currency={row.currency} /><p className="text-xs capitalize text-muted">{row.type}</p></div>
          </li>)}
        </ul> : <p className="text-sm text-muted">No transactions recorded for this day.</p>}
        {byDay.has(selected) ? <>
          <h3 className="mb-2 mt-5 text-sm font-semibold">Calendar items</h3>
          <ul className="space-y-2">
                {byDay.get(selected)?.map((e, i) => {
                  const n = NATURE[e.nature];
                  return (
                    <li key={i} className="flex flex-wrap items-baseline justify-between gap-x-4">
                      <Link href={e.href} className="text-sm font-medium text-primary underline-offset-2 hover:underline">
                        {e.title}
                      </Link>
                      <span className="text-xs text-muted">
                        {KIND_LABEL[e.kind]}
                        {e.amount !== null ? <> · <Money minor={e.amount} currency={ctx.space.currency} /></> : null}
                        {" · "}
                        <span className={n.tone}>{e.state === "overdue" && e.nature !== "actual" ? "Overdue" : n.label}</span>
                      </span>
                    </li>
                  );
                })}
          </ul>
        </> : null}
      </section>
    </>
  );
}
