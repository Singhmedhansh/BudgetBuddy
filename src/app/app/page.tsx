import type { Metadata } from "next";
import Link from "next/link";
import { DashboardAccountSelect } from "@/components/app/DashboardAccountSelect";
import { Suspense } from "react";
import { LoadSampleButton } from "@/components/app/sample-data-forms";
import { ProfileBanner } from "@/components/app/ProfileBanner";
import { UpdateBalances } from "@/components/app/UpdateBalances";
import { formatMoney } from "@/domain/money";
import { EmptyState, formatDate, formatDay, Money, Notice, PageHeader } from "@/components/app/ui";
import { TRIAL_DAYS } from "@/config/plans";
import { checkoutProviders } from "@/server/payments/config";
import { resolveEntitlement, type EntitlementRow } from "@/server/payments/entitlements";
import { TrendChart } from "@/components/app/TrendChart";
import { monthsBack, shares } from "@/domain/analytics";
import { displayAmount } from "@/domain/display";
import { normalizeDashboardPrefs } from "@/domain/profile";
import { periodTotals, spendingByCategory, type LedgerAccount } from "@/domain/ledger";
import { localDate, monthRange } from "@/domain/period";
import { addDays } from "@/domain/recurrence";
import { measureServer } from "@/server/perf";
import { requireSpace } from "@/server/context";
import { listGoals, listRecurring, todayFor } from "@/server/planning";
import { currentMonth, listAccounts, listBudgets, listCategories, postingsInRange, recentTransactions } from "@/server/queries";
import { isLiability } from "@/server/types";

export const metadata: Metadata = { title: "Dashboard" };

const SWATCH = ["var(--primary)", "var(--info)", "var(--warn)", "var(--neg)", "var(--line-strong)"];

/**
 * Invites a person on the Free plan who has never had a subscription to start the free trial. Shown only when a payment
 * provider is configured and the person can still take the trial; renders nothing otherwise, and never blocks the page.
 */
async function TrialPrompt({ supabase }: { supabase: Awaited<ReturnType<typeof requireSpace>>["supabase"] }) {
  const providers = checkoutProviders();
  if (providers.razorpay.length === 0 && providers.paypal.length === 0) return null;
  const [{ data: ent }, { count }] = await Promise.all([
    supabase.from("entitlements").select("plan,status,current_period_end").maybeSingle(),
    supabase.from("billing_subscriptions").select("id", { count: "exact", head: true }).not("started_at", "is", null),
  ]);
  if (resolveEntitlement(ent as EntitlementRow | null, new Date()).plan === "pro" || (count ?? 0) > 0) return null;
  return (
    <Notice kind="success">
      Try FinTrack One free for {TRIAL_DAYS} days.{" "}
      <Link href="/app/checkout" className="font-semibold underline underline-offset-2">
        Start your free trial
      </Link>
    </Notice>
  );
}

export default async function DashboardPage({ searchParams }: { searchParams: Promise<{ account?: string }> }) {
  const { account: requestedAccount } = await searchParams;
  const account = typeof requestedAccount === "string" && /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(requestedAccount) ? requestedAccount : undefined;
  const ctx = await requireSpace();
  const { space, profile } = ctx;
  const month = await currentMonth(ctx);
  const accountList = measureServer("dashboard.accounts_and_balances", () => listAccounts(ctx));
  // Most visits are for all accounts, so the preview can start alongside the balance query.
  const recent = !normalizeDashboardPrefs(profile.dashboard_prefs).recent ? null : account
    ? accountList.then((rows) => rows.length ? recentTransactions(ctx, rows.find((row) => row.id === account)?.id) : [])
    : recentTransactions(ctx);
  const accounts = await accountList;
  if (accounts.length === 0) {
    return (
      <>
        <PageHeader title="Dashboard" description="Your overview will fill in as you add accounts and transactions." />
        <ProfileBanner profile={profile} />
        <Suspense fallback={null}>
          <TrialPrompt supabase={ctx.supabase} />
        </Suspense>
        <EmptyState
          title="Start with an account"
          body="Enter your current balance to get started. Then tell Finn when you spend or receive money."
          action={{ href: "/app/accounts/new", label: "Add an account" }}
        />
        <div className="mt-8 rounded-2xl border border-line bg-surface p-5 sm:p-6">
          <h2 className="font-semibold">Just looking around?</h2>
          <p className="mb-4 mt-1 text-sm text-muted">Load a fictional household to see the dashboard, budgets and reports with real-looking numbers. You can remove it later.</p>
          <LoadSampleButton />
        </div>
      </>
    );
  }

  const selectedAccount = accounts.find((row) => row.id === account);
  const held = accounts.filter((a) => !isLiability(a.type)).reduce((s, a) => s + a.balance, 0);
  const balance = selectedAccount ? (isLiability(selectedAccount.type) ? -selectedAccount.balance : selectedAccount.balance) : held;
  const transactionHref = selectedAccount ? `/app/transactions?account=${selectedAccount.id}` : "/app/transactions";
  const monthLabel = new Intl.DateTimeFormat("en-IN", { timeZone: profile.timezone, month: "long", year: "numeric" }).format(month.from);

  return (
    <>
      <PageHeader title="Dashboard" description={`${monthLabel}. Figures come from the transactions you have recorded.`} action={{ href: "/app/assistant", label: "Ask Finn" }} help={{ slug: "how-totals-work", label: "how these figures are worked out" }} />
      <ProfileBanner profile={profile} />
      <Suspense fallback={null}>
        <TrialPrompt supabase={ctx.supabase} />
      </Suspense>

      <section aria-label="Current balance" className="relative overflow-hidden rounded-2xl bg-ink p-6 text-white shadow-card sm:p-7">
        <p className="text-sm text-white/70">Current balance</p>
        <p className="mt-1 text-4xl font-semibold tracking-tight sm:text-5xl">
          <Money minor={balance} currency={selectedAccount?.currency ?? space.currency} />
        </p>
        <DashboardAccountSelect
          account={selectedAccount?.id ?? ""}
          options={[{ value: "", label: "All accounts" }, ...accounts.map(({ id, name }) => ({ value: id, label: name }))]}
        />
        <p className="mt-3 text-xs text-white/70">{selectedAccount ? "Based on what you recorded in this account." : "Total in your cash, bank, wallet and other asset accounts. Card and loan balances are separate."}</p>
        <Link href={transactionHref} className="mt-4 inline-block text-sm text-mint underline underline-offset-4">View transactions</Link>
      </section>

      <UpdateBalances
        accounts={accounts.map((a) => ({ id: a.id, name: a.name, current: formatMoney(a.balance, a.currency), owed: isLiability(a.type) }))}
      />

      <Suspense fallback={<p role="status" className="mt-6 text-sm text-muted">Loading your spending overview…</p>}>
        <DashboardDetails ctx={ctx} accounts={accounts} accountId={selectedAccount?.id} recentRows={recent} />
      </Suspense>
    </>
  );
}

async function DashboardDetails({ ctx, accounts, accountId, recentRows }: {
  ctx: Awaited<ReturnType<typeof requireSpace>>;
  accounts: Awaited<ReturnType<typeof listAccounts>>;
  accountId?: string;
  recentRows: ReturnType<typeof recentTransactions> | null;
}) {
  const { space, profile } = ctx;
  const tz = profile.timezone;
  const prefs = normalizeDashboardPrefs(profile.dashboard_prefs);
  const month = await currentMonth(ctx);
  const trendMonths = monthsBack(month.year, month.month, 6);
  const from = prefs.trend ? monthRange(trendMonths[0].year, trendMonths[0].month, tz).from : month.from;
  const showSetup = !space.is_sample && new Date().getTime() - Date.parse(profile.onboarding_completed_at ?? "") < 7 * 86_400_000;
  const [budgets, recent, cats, bills, subs, goals, trendData, firstEntry] = await Promise.all([
    prefs.budgets ? listBudgets(ctx) : [],
    recentRows ?? [],
    prefs.categories ? listCategories(ctx) : [],
    prefs.upcoming ? listRecurring(ctx, "bill") : [],
    prefs.upcoming ? listRecurring(ctx, "subscription") : [],
    prefs.goals ? listGoals(ctx) : [],
    measureServer("dashboard.ledger", () => postingsInRange(ctx, from, month.to)),
    showSetup ? ctx.supabase.from("transactions").select("id").eq("space_id", space.id)
      .eq("status", "posted").in("type", ["expense", "income"]).is("reversal_of", null).limit(1) : null,
  ]);
  const today = todayFor(ctx);
  const upcoming = [...bills, ...subs].filter((item) => item.due && item.due.date <= addDays(today, 30))
    .sort((a, b) => a.due!.date.localeCompare(b.due!.date)).slice(0, 5);
  const activeGoals = goals.filter((goal) => goal.status === "active").slice(0, 3);
  const transactionHref = accountId ? `/app/transactions?account=${accountId}` : "/app/transactions";
  const owed = accounts.filter((account) => isLiability(account.type)).reduce((sum, account) => sum + account.balance, 0);
  const { postings, kinds } = trendData;
  const ledger: LedgerAccount[] = [...kinds].map(([id, kind]) => ({ id, kind, currency: space.currency }));
  const visiblePostings = accountId ? postings.filter((p) => p.entries.some((e) => e.accountId === accountId)) : postings;
  const totals = periodTotals(ledger, visiblePostings, month.from, month.to);
  const byCat = spendingByCategory(ledger, visiblePostings, month.from, month.to);
  const catName = new Map(cats.map((x) => [x.id, x.name]));
  const catShares = shares([...byCat].map(([id, amount]) => ({ key: id, amount })));
  const top = catShares.sort((a, b) => b.amount - a.amount).slice(0, 5);
  const trend = trendMonths.map((m) => {
    const r = monthRange(m.year, m.month, tz);
    const t = periodTotals(ledger, visiblePostings, r.from, r.to);
    return { label: new Intl.DateTimeFormat("en-IN", { timeZone: "UTC", month: "short" }).format(new Date(Date.UTC(m.year, m.month - 1, 1))), income: t.income, expenses: t.expenses };
  });

  const attention = budgets.flatMap((b) => b.lines.filter((l) => l.level !== "ok").map((l) => ({ b, l })));
  const focusBudget = budgets.flatMap((b) => b.lines).find((line) => line.status.remaining > 0);
  const flowTotal = totals.income + totals.expenses;
  const keptPct = totals.income > 0 ? Math.max(0, Math.round(((totals.income - totals.expenses) / totals.income) * 100)) : null;
  const dateParams = { from: dateKey(month.from, tz), to: dateKey(new Date(month.to.getTime() - 1), tz) };

  return (
    <div className="mt-6">
      {firstEntry && !firstEntry.error && firstEntry.data.length === 0 ? (
        <Panel title="Add your first transaction">
          <p className="text-sm text-muted">Record one expense or import a bank statement. Your spending breakdown updates once you confirm.</p>
          <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2 text-sm font-medium text-primary">
            <Link href="/app/assistant?first=1" className="underline underline-offset-4">Record with Finn</Link>
            <Link href="/app/import" className="underline underline-offset-4">Import a statement</Link>
            <Link href="/app/transactions/new" className="underline underline-offset-4">Enter manually</Link>
          </div>
        </Panel>
      ) : null}
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <Stat label="Income this month" note="Received, not expected">
            <Money minor={totals.income} currency={space.currency} className="text-pos-text" />
          </Stat>
          <Stat label="Spending this month" note="Transfers are not counted">
            <Money minor={totals.expenses} currency={space.currency} />
            {flowTotal > 0 ? (
              <span className="mt-3 block" aria-hidden>
                <span className="flex h-1.5 overflow-hidden rounded-full bg-sunken">
                  <i className="anim-grow block bg-pos" style={{ width: `${(totals.income / flowTotal) * 100}%` }} />
                </span>
              </span>
            ) : null}
            {keptPct !== null ? <span className="mt-2 block text-xs font-normal text-muted">You kept about {keptPct}% of what came in.</span> : null}
          </Stat>
        </div>
      {prefs.categories || prefs.budgets ?<div className={`mt-6 grid gap-6 ${prefs.categories && prefs.budgets ? "lg:grid-cols-2" : ""}`}>
        {prefs.categories ? (
        <Panel title="Where it went" action={{ href: "/app/analytics", label: "Analytics" }}>
          {top.length === 0 ? (
            <p className="text-sm text-muted">No spending recorded this month yet.</p>
          ) : (
            <>
              <div className="flex h-2.5 overflow-hidden rounded-full bg-sunken" role="presentation">
                {top.map((s, i) => (
                  <i key={s.key} className="anim-grow block" style={{ width: `${s.percent}%`, background: SWATCH[i % SWATCH.length], animationDelay: `${i * 80}ms` }} />
                ))}
              </div>
              <ul className="mt-4 space-y-2.5 text-sm">
                {top.map((s, i) => (
                  <li key={s.key} className="flex items-center justify-between gap-3">
                    <span className="flex min-w-0 items-center gap-2.5">
                      <i aria-hidden className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ background: SWATCH[i % SWATCH.length] }} />
                      <span className="truncate">{catName.get(s.key) ?? "Other"}</span>
                    </span>
                    <Link href={`/app/transactions?${new URLSearchParams({ ...dateParams, spending: "1", cat: s.key, ...(accountId ? { account: accountId } : {}) })}`} aria-label={`View ${catName.get(s.key) ?? "category"} transactions`} className="num shrink-0 text-muted underline-offset-4 hover:underline">
                      <Money minor={s.amount} currency={space.currency} className="text-fg" /> · {s.percent}%
                    </Link>
                  </li>
                ))}
              </ul>
            </>
          )}
        </Panel>
        ) : null}

        {prefs.budgets ? (
        <Panel title="Budget watch" action={{ href: "/app/budgets", label: "Budgets" }}>
          {budgets.length === 0 ? (
            <p className="text-sm text-muted">
              No budgets yet.{" "}
              <Link href="/app/budgets/new" className="text-primary hover:underline">
                Create one
              </Link>{" "}
              to see what is left in each category.
            </p>
          ) : attention.length === 0 ? (
            <p className="text-sm text-muted">{focusBudget ? <>You have <Money minor={focusBudget.status.remaining} currency={space.currency} /> left for {focusBudget.categoryName} this month.</> : "Every budgeted category is within its limit."}</p>
          ) : (
            <ul className="space-y-3">
              {attention.map(({ b, l }) => {
                const pct = Math.min(100, Math.round((l.status.usedRatio ?? 0) * 100));
                return (
                  <li key={`${b.id}-${l.categoryId}`} className="text-sm">
                    <div className="mb-1.5 flex items-baseline justify-between gap-3">
                      <span className="font-medium">{l.categoryName}</span>
                      <span className={`text-xs ${l.level === "over" ? "text-neg-text" : "text-warn-text"}`}>
                        {l.level === "over" ? "Over by " : "Left: "}
                        <Money minor={l.level === "over" ? l.status.overBudget : l.status.remaining} currency={space.currency} />
                      </span>
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-sunken" aria-hidden>
                      <div className={`anim-grow h-full rounded-full ${l.level === "over" ? "bg-neg" : "bg-warn"}`} style={{ width: `${pct}%` }} />
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
          {owed > 0 ? (
            <p className="mt-5 border-t border-line pt-4 text-xs leading-relaxed text-muted">
              You owe <Money minor={owed} currency={space.currency} className="font-medium text-fg" /> on cards and loans. Repayments are transfers and are not counted as spending.
            </p>
          ) : null}
        </Panel>
        ) : null}
      </div> : null}

      {prefs.upcoming || prefs.goals ? <div className={`mt-6 grid gap-6 ${prefs.upcoming && prefs.goals ? "lg:grid-cols-2" : ""}`}>
        {prefs.upcoming ? (
        <Panel title="Coming up" action={{ href: "/app/calendar", label: "Calendar" }}>
          {upcoming.length === 0 ? (
            <p className="text-sm text-muted">
              Nothing due in the next 30 days.{" "}
              <Link href="/app/bills/new" className="text-primary hover:underline">
                Add a bill
              </Link>{" "}
              to be reminded before it is due.
            </p>
          ) : (
            <ul className="divide-y divide-line">
              {upcoming.map((i) => (
                <li key={i.id} className="flex items-center justify-between gap-3 py-2.5 text-sm first:pt-0 last:pb-0">
                  <div className="min-w-0">
                    <p className="truncate font-medium">{i.name}</p>
                    <p className={`text-xs ${i.due!.state === "overdue" ? "text-neg-text" : i.due!.state === "due_soon" ? "text-warn-text" : "text-muted"}`}>
                      {i.due!.state === "overdue" ? "Overdue since " : "Due "}
                      {formatDay(i.due!.date)}
                    </p>
                  </div>
                  <Money minor={i.amount} currency={space.currency} className="shrink-0 font-medium" />
                </li>
              ))}
            </ul>
          )}
        </Panel>
        ) : null}

        {prefs.goals ? (
        <Panel title="Savings goals" action={{ href: "/app/goals", label: "Goals" }}>
          {activeGoals.length === 0 ? (
            <p className="text-sm text-muted">
              No active goals.{" "}
              <Link href="/app/goals/new" className="text-primary hover:underline">
                Create one
              </Link>{" "}
              and put money towards it.
            </p>
          ) : (
            <ul className="space-y-4">
              {activeGoals.map((g) => (
                <li key={g.id} className="text-sm">
                  <div className="mb-1.5 flex items-baseline justify-between gap-3">
                    <span className="truncate font-medium">{g.name}</span>
                    <span className="shrink-0 text-xs text-muted">
                      <Money minor={g.saved} currency={space.currency} /> of <Money minor={g.target} currency={space.currency} />
                    </span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-sunken" role="img" aria-label={`${Math.round(g.ratio * 100)} percent saved`}>
                    <div className="anim-grow h-full rounded-full bg-primary" style={{ width: `${Math.min(100, Math.round(g.ratio * 100))}%` }} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Panel>
        ) : null}
      </div> : null}

      {prefs.recent || prefs.trend ? <div className={`mt-6 grid gap-6 ${prefs.recent && prefs.trend ? "lg:grid-cols-[1.3fr_1fr]" : ""}`}>
        {prefs.recent ? (
        <Panel title="Recent transactions" action={{ href: transactionHref, label: "View all" }}>
          {recent.length === 0 ? (
            <EmptyState title="No transactions yet" body="Tell Finn about an expense or income and it will show up here after you save it." action={{ href: "/app/assistant", label: "Ask Finn" }} />
          ) : (
            <ul className="-my-1 divide-y divide-line">
              {recent.map((t) => {
                const label = t.merchant || t.description || t.categoryName || "Transaction";
                return (
                  <li key={t.id} className="flex items-center gap-3.5 py-3">
                    <span aria-hidden className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-sage text-xs font-semibold text-primary">
                      {label.trim()[0]?.toUpperCase()}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{label}</p>
                      <p className="truncate text-xs text-muted">
                        {formatDate(t.occurred_at, tz)} · {t.type === "transfer" ? "Transfer" : t.categoryName}
                      </p>
                    </div>
                    <Money minor={displayAmount({ type: t.type, amount: t.amount, isReversal: Boolean(t.reversal_of) })} currency={t.currency} signed={t.type !== "transfer" && t.type !== "adjustment"} className="shrink-0 text-sm" />
                  </li>
                );
              })}
            </ul>
          )}
        </Panel>
        ) : null}

        {prefs.trend ? (
        <Panel title="Six months" action={{ href: "/app/analytics?range=6m", label: "Details" }}>
          <TrendChart data={trend} currency={space.currency} />
        </Panel>
        ) : null}
      </div> : null}
    </div>
  );
}

function dateKey(date: Date, tz: string) {
  const { year, month, day } = localDate(date, tz);
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function Stat({ label, note, children }: { label: string; note: string; children: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-line bg-surface p-5 transition-shadow hover:shadow-card">
      <p className="text-sm text-muted">{label}</p>
      <p className="mt-1 text-2xl font-semibold tracking-tight">{children}</p>
      <p className="mt-1 text-xs text-muted">{note}</p>
    </div>
  );
}

function Panel({ title, action, children }: { title: string; action?: { href: string; label: string }; children: React.ReactNode }) {
  return (
    <section aria-label={title} className="min-w-0 rounded-2xl border border-line bg-surface p-5 sm:p-6">
      <div className="mb-4 flex items-baseline justify-between gap-3">
        <h2 className="font-semibold">{title}</h2>
        {action ? (
          <Link href={action.href} className="text-sm text-primary hover:underline">
            {action.label}
          </Link>
        ) : null}
      </div>
      {children}
    </section>
  );
}
