import type { Metadata } from "next";
import Link from "next/link";
import { Money, PageHeader } from "@/components/app/ui";
import { requirePlatformOwner } from "@/server/admin-context";

export const metadata: Metadata = { title: "Growth overview" };

interface GrowthSummary {
  today: string;
  tracked_from: string | null;
  weekly_active: number;
  monthly_active: number;
  returning_active: number;
  signups: number;
  onboarded: number;
  first_account: number;
  first_transaction: number;
  first_finn: number;
  trials: number;
  paid_active: number;
  daily: { day: string; active: number; signups: number }[];
  payments: { currency: string; successful: number; failed: number; refunded: number; gross_minor: string; net_minor: string | null }[];
}

function Cards({ values }: { values: [string, number | string][] }) {
  return (
    <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {values.map(([label, value]) => (
        <div key={label} className="rounded-xl border border-line bg-surface p-4">
          <dt className="text-sm text-muted">{label}</dt>
          <dd className="mt-1 text-xl font-semibold tabular-nums">{typeof value === "number" ? value.toLocaleString("en-IN") : value}</dd>
        </div>
      ))}
    </dl>
  );
}

export default async function GrowthOverview({ searchParams }: { searchParams: Promise<{ days?: string }> }) {
  const { supabase } = await requirePlatformOwner();
  const { days } = await searchParams;
  const range = days === "7" ? 7 : 30;
  const { data, error } = await supabase.rpc("admin_growth_summary", { p_days: range });
  const summary = data as GrowthSummary | null;
  const today = summary?.daily.find((row) => row.day === summary.today);

  return (
    <>
      <PageHeader title="Growth overview" description="FinTrack activity, new accounts and collections. Reporting days use India Standard Time." />
      <nav aria-label="Reporting period" className="mb-6 flex gap-2">
        {[7, 30].map((days) => <Link key={days} href={`/app/admin?days=${days}`} aria-current={range === days ? "page" : undefined} className={`rounded-full border px-4 py-2 text-sm ${range === days ? "border-primary bg-sage" : "border-line-strong"}`}>{days} days</Link>)}
        {summary ? <a href={`/api/admin/growth/export?days=${range}`} className="rounded-full border border-line-strong px-4 py-2 text-sm text-primary">Download daily CSV</a> : null}
      </nav>
      {error || !summary ? <p role="alert" className="text-neg-text">Growth figures are unavailable.</p> : (
        <div className="space-y-8">
          <section aria-labelledby="activity-title">
            <h2 id="activity-title" className="mb-3 text-lg font-semibold">Signed-in activity</h2>
            <Cards values={[
              ["Active today", summary.tracked_from ? today?.active ?? 0 : "Unavailable"],
              ["Active in 7 days", summary.tracked_from ? summary.weekly_active : "Unavailable"],
              ["Active in 30 days", summary.tracked_from ? summary.monthly_active : "Unavailable"],
              ["Active on multiple days", summary.tracked_from ? summary.returning_active : "Unavailable"],
            ]} />
            <p className="mt-2 text-sm text-muted">{summary.tracked_from ? `Recorded from ${summary.tracked_from}. A user counts once per day after onboarding when the signed-in app is visible.` : "Activity has not been recorded yet."}</p>
          </section>
          <section aria-labelledby="activation-title">
            <h2 id="activation-title" className="mb-3 text-lg font-semibold">New users and activation</h2>
            <Cards values={[["Verified profiles", summary.signups], ["Finished onboarding", summary.onboarded], ["Added an account", summary.first_account], ["Recorded a transaction", summary.first_transaction], ["Sent a Finn message", summary.first_finn], ["Signup to first record", summary.signups ? `${Math.round(summary.first_transaction / summary.signups * 100)}%` : "No signups"]]} />
            <p className="mt-2 text-sm text-muted">Activation counts use verified FinTrack profiles created in the selected period and their recorded activity.</p>
            <div className="mt-3 overflow-x-auto rounded-xl border border-line bg-surface">
              <table className="w-full text-left text-sm">
                <caption className="sr-only">Daily verified profiles and active users</caption>
                <thead><tr><th scope="col" className="p-3">Day</th><th scope="col" className="p-3">Verified profiles</th><th scope="col" className="p-3">Active users</th></tr></thead>
                <tbody>{[...summary.daily].reverse().map((row) => (
                  <tr key={row.day} className="border-t border-line">
                    <th scope="row" className="p-3 font-normal">{row.day}</th><td className="p-3">{row.signups}</td><td className="p-3">{summary.tracked_from && row.day >= summary.tracked_from ? row.active : "Unavailable"}</td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
          </section>
          <section aria-labelledby="revenue-title">
            <h2 id="revenue-title" className="mb-3 text-lg font-semibold">Payments and collections</h2>
            <Cards values={[["Current trials", summary.trials], ["Current paid subscriptions", summary.paid_active]]} />
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              {summary.payments.map((payment) => (
                <div key={payment.currency} className="rounded-xl border border-line bg-surface p-4">
                  <h3 className="font-semibold">{payment.currency}</h3>
                  <dl className="mt-2 grid grid-cols-2 gap-3 text-sm">
                    <div><dt className="text-muted">Gross collections</dt><dd><Money minor={Number(payment.gross_minor)} currency={payment.currency} /></dd></div>
                    <div><dt className="text-muted">After refunds</dt><dd>{payment.net_minor === null ? "Unavailable" : <Money minor={Number(payment.net_minor)} currency={payment.currency} />}</dd></div>
                    <div><dt className="text-muted">Successful</dt><dd>{payment.successful}</dd></div>
                    <div><dt className="text-muted">Failed</dt><dd>{payment.failed}</dd></div>
                    <div><dt className="text-muted">Refunded or partly refunded</dt><dd>{payment.refunded}</dd></div>
                  </dl>
                </div>
              ))}
            </div>
            {summary.payments.length === 0 ? <p className="mt-2 text-sm text-muted">No payment records in this period.</p> : null}
            <p className="mt-2 text-sm text-muted">Collections use recorded billing events. Provider fees, partial refund amounts and trial-to-paid conversion are unavailable.</p>
          </section>
        </div>
      )}
    </>
  );
}
