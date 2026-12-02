import type { Metadata } from "next";
import { ImportRows } from "@/components/app/ImportRows";
import Link from "next/link";
import { notFound } from "next/navigation";
import { commitImportAction, matchStatementBalanceAction, type JobRow } from "@/app/app/import/actions";
import { balanceAsOf, BANK_LIKE, comparableOn } from "@/server/statement-match";
import { Money, Notice, PageHeader } from "@/components/app/ui";
import { formatMoney } from "@/domain/money";
import { getFormatPrefs } from "@/lib/format-prefs";
import { requireSpace } from "@/server/context";
import { listCategories } from "@/server/queries";

export const metadata: Metadata = { title: "Review import" };

export default async function ReviewPage({ params, searchParams }: { params: Promise<{ job: string }>; searchParams: Promise<{ error?: string; matched?: string; rulesFailed?: string }> }) {
  const { job: id } = await params;
  const sp = await searchParams;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const ctx = await requireSpace();
  const { data: job } = await ctx.supabase.from("import_jobs").select("*").eq("id", id).eq("space_id", ctx.space.id).maybeSingle();
  if (!job) notFound();
  const rows = job.rows as JobRow[];
  const problems = (job.problems ?? []) as { line: number; reason: string }[];
  const c = ctx.space.currency;
  const closing = job.statement_closing_minor == null ? null : Number(job.statement_closing_minor);
  const closingDate = (job.statement_closing_date as string | null) ?? null;
  const { data: acct } = closing !== null ? await ctx.supabase.from("accounts").select("*").eq("id", job.account_id).maybeSingle() : { data: null };
  const matchable = closing !== null && closingDate !== null && acct && BANK_LIKE.has(acct.type as string) && comparableOn(closingDate, acct.balance_from as string | null, ctx.profile.timezone);
  const asOf = matchable ? await balanceAsOf(ctx, job.account_id as string, closingDate!) : null;

  if (job.status === "committed") {
    const dates = rows.filter((row) => row.include).map((row) => row.date).sort();
    const analyticsHref = dates.length ? `/app/analytics?range=custom&from=${dates[0]}&to=${dates.at(-1)}` : "/app/analytics";
    const s = (job.summary ?? {}) as { imported?: number; skipped_already_imported?: number; excluded?: number };
    return (
      <>
        <PageHeader back={{ href: "/app/import" }} title="Import finished" description={job.filename as string} />
        <Notice kind="success">
          Imported {s.imported ?? 0} transaction{s.imported === 1 ? "" : "s"}. {s.skipped_already_imported ? `${s.skipped_already_imported} were already imported and skipped. ` : ""}
          {s.excluded ? `${s.excluded} were left out by you or flagged for review.` : ""}
        </Notice>
        {sp.error ? <Notice kind="error">{sp.error}</Notice> : null}
        {sp.rulesFailed ? <Notice kind="error">The statement was imported. Some category rules could not be saved. Check for conflicting categories or try again on a later import.</Notice> : null}
        {sp.matched ? <Notice kind="success">{acct?.name ?? "The account"} now matches the balance on your statement.</Notice> : null}
        {matchable && asOf !== null && asOf !== closing ? (
          <section aria-labelledby="match" className="mb-6 rounded-xl border border-warn/50 bg-warn/10 p-5 text-sm">
            <h2 id="match" className="font-semibold">Your bank says <Money minor={closing!} currency={c} />, FinTrack says <Money minor={asOf} currency={c} /></h2>
            <p className="mt-2 max-w-[62ch] leading-relaxed text-muted">On {closingDate}, the statement&rsquo;s closing balance and {acct!.name} in FinTrack differ by <Money minor={Math.abs(closing! - asOf)} currency={c} />. This usually means the opening balance was never entered, or some transactions from before this statement are missing. Matching adds one adjustment, labelled &ldquo;Balance matched to bank statement&rdquo;, that you can reverse at any time.</p>
            <form action={matchStatementBalanceAction} className="mt-4">
              <input type="hidden" name="job" value={id} />
              <button type="submit" className="rounded-full bg-primary px-5 py-2 text-sm font-semibold text-primary-fg hover:bg-primary-hover">Match FinTrack to the statement</button>
            </form>
          </section>
        ) : matchable && asOf === closing && !sp.matched ? (
          <p className="mb-6 text-sm text-pos-text">{acct!.name} matches the closing balance on your statement (<Money minor={closing!} currency={c} /> on {closingDate}).</p>
        ) : null}
        {problems.length > 0 ? (
          <p className="mb-6 text-sm">
            {problems.length} row{problems.length === 1 ? "" : "s"} in the file could not be read. <a href={`/app/import/${id}/errors`} className="font-medium text-primary hover:underline">Download the error report (CSV)</a>.
          </p>
        ) : null}
        <div className="flex flex-wrap gap-4 text-sm">
          <Link href="/app/transactions?source=import" className="font-medium text-primary hover:underline">View imported transactions</Link>
          <Link href={analyticsHref} className="font-medium text-primary hover:underline">See spending breakdown</Link>
          <Link href="/app" className="font-medium text-primary hover:underline">View dashboard</Link>
          <Link href="/app/import" className="text-muted hover:text-fg">Import another file</Link>
        </div>
      </>
    );
  }

  const [expense, income, rules] = await Promise.all([
    listCategories(ctx, "expense"),
    listCategories(ctx, "income"),
    ctx.supabase.from("import_category_rules").select("narration").eq("space_id", ctx.space.id).limit(1),
  ]);
  const counts = { new: 0, already_imported: 0, possible_duplicate: 0 };
  rows.forEach((r) => counts[r.flag]++);
  const moneyIn = rows.reduce((sum, row) => sum + Math.max(0, row.amount), 0);
  const moneyOut = rows.reduce((sum, row) => sum + Math.max(0, -row.amount), 0);
  const projected = asOf === null ? null : asOf + rows.filter((r) => r.include && r.date <= closingDate!).reduce((sum, r) => sum + r.amount, 0);

  const numberLocale = getFormatPrefs().numberLocale;
  const amounts = rows.map(({ amount }) => `${amount < 0 ? "-" : amount > 0 ? "+" : ""}${formatMoney(Math.abs(amount), c, numberLocale)}`);

  return (
    <>
      <PageHeader back={{ href: "/app/import" }} title="Review import" description={`${job.filename as string}. Nothing is saved until you confirm. Untick any row to leave it out and change a category if the suggestion is wrong.`} />
      {sp.error ? <Notice kind="error">{sp.error}</Notice> : null}
      <p className="mb-6 text-sm text-muted">
        {rows.length} readable row{rows.length === 1 ? "" : "s"}: {counts.new} new, {counts.already_imported} already imported (left out), {counts.possible_duplicate} possible duplicate{counts.possible_duplicate === 1 ? "" : "s"} (left out until you tick them).
        {problems.length > 0 ? (
          <> {problems.length} row{problems.length === 1 ? "" : "s"} could not be read, see below.</>
        ) : null}
      </p>

      <dl className="mb-6 grid grid-cols-2 gap-4 rounded-xl border border-line bg-surface p-4 text-sm">
        <div><dt className="text-muted">Money in across readable rows</dt><dd><Money minor={moneyIn} currency={c} /></dd></div>
        <div><dt className="text-muted">Money out across readable rows</dt><dd><Money minor={moneyOut} currency={c} /></dd></div>
      </dl>
      {matchable && projected !== null ? (
        <p className="mb-6 rounded-xl border border-line bg-surface p-4 text-sm leading-relaxed">
          Your statement ends on {closingDate} with a balance of <Money minor={closing!} currency={c} className="font-semibold" />. With the ticked new rows, FinTrack would show about{" "}
          <Money minor={projected} currency={c} className="font-semibold" /> for {acct!.name} on that date.
          {projected !== closing ? <> The difference is <Money minor={Math.abs(closing! - projected)} currency={c} /> before any changes to the selection. Check the opening balance and excluded rows.</> : null}
        </p>
      ) : null}

      <form action={commitImportAction}>
        <input type="hidden" name="job" value={id} />
        <ImportRows key={id} rows={rows} amounts={amounts} rulesAvailable={!rules.error} expense={expense} income={income} />

        {problems.length > 0 ? (
          <details className="mt-8 rounded-md border border-line-strong p-4 text-sm">
            <summary className="cursor-pointer font-medium">{problems.length} row{problems.length === 1 ? "" : "s"} could not be read</summary>
            <ul className="mt-3 space-y-1 text-muted">
              {problems.slice(0, 50).map((p) => (<li key={p.line}>Line {p.line}: {p.reason}</li>))}
            </ul>
            <a href={`/app/import/${id}/errors`} className="mt-3 inline-block font-medium text-primary hover:underline">Download the full error report (CSV)</a>
          </details>
        ) : null}

        <div className="mt-8 flex items-center gap-4">
          <button type="submit" className="rounded-md bg-primary px-5 py-2.5 text-sm font-semibold text-primary-fg hover:bg-primary-hover">Confirm and import</button>
          <Link href="/app/import" className="text-sm text-muted hover:text-fg">Cancel</Link>
        </div>
      </form>
    </>
  );
}
