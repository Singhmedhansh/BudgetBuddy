"use client";

import { useActionState } from "react";
import { BRAND } from "@/config/brand";
import { planById } from "@/config/plans";
import { formatMoney } from "@/domain/money";
import { lookupCustomer } from "./actions";

const money = (amount: number, currency: string) => formatMoney(amount, currency, currency === "INR" ? "en-IN" : "en-US");
const date = (value: string | null) => value?.slice(0, 10) ?? "Unavailable";

export function LookupForm() {
  const [{ customer, error }, action, pending] = useActionState(lookupCustomer, {});
  return (
    <>
      <form action={action} className="mb-6 flex flex-wrap items-end gap-3">
        <label className="grid gap-1 text-sm">Customer email
          <input name="email" type="email" maxLength={254} required className="min-h-11 w-72 max-w-full rounded-md border border-line-strong bg-surface px-3" />
        </label>
        <button disabled={pending} className="min-h-11 rounded-full bg-primary px-5 text-sm font-semibold text-primary-fg">{pending ? "Searching…" : "Find customer"}</button>
      </form>
      {error ? <p role="status" className="text-muted">{error}</p> : null}
      {customer ? (
        <div className="space-y-6">
          <section className="rounded-xl border border-line bg-surface p-4">
            <h2 className="break-words font-semibold">{customer.email}</h2>
            <dl className="mt-3 grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
              {[
                ["Email", customer.verified ? "Verified" : "Unverified"],
                ["Plan", planById(customer.plan === "pro" ? "pro" : "free").name],
                ["Country", customer.country ?? "Unavailable"],
                ["Joined", date(customer.created_at)],
                ["Onboarded", customer.onboarded_at ? date(customer.onboarded_at) : "Pending"],
                ["Last active (IST)", customer.last_active ?? "Unavailable"],
              ].map(([label, value]) => <div key={label}><dt className="text-muted">{label}</dt><dd>{value}</dd></div>)}
            </dl>
          </section>
          <section>
            <h2 className="mb-2 font-semibold">Recent subscriptions</h2>
            {customer.subscriptions.length ? <ul className="divide-y divide-line rounded-xl border border-line bg-surface">
              {customer.subscriptions.map((row) => <li key={`${row.provider}:${row.provider_subscription_id}`} className="break-words p-3 text-sm">
                <p className="font-medium">{money(row.amount_minor, row.currency)} / {row.interval} · {row.status}</p>
                <p className="text-muted">{row.provider} · {row.provider_subscription_id}</p>
                <p className="text-muted">Created {date(row.created_at)} · Period ends {date(row.current_period_end)}{row.cancel_at_period_end ? " · Cancels at period end" : ""}</p>
              </li>)}
            </ul> : <p className="text-sm text-muted">No subscriptions recorded in {BRAND.name}.</p>}
          </section>
          <section>
            <h2 className="mb-2 font-semibold">Recent payments</h2>
            {customer.payments.length ? <ul className="divide-y divide-line rounded-xl border border-line bg-surface">
              {customer.payments.map((row) => <li key={`${row.provider}:${row.provider_payment_id}`} className="break-words p-3 text-sm">
                <p className="font-medium">{money(row.amount_minor, row.currency)} · {row.status}</p>
                <p className="text-muted">{row.provider} · {row.provider_payment_id} · {date(row.paid_at ?? row.created_at)}</p>
              </li>)}
            </ul> : <p className="text-sm text-muted">No payments recorded.</p>}
          </section>
        </div>
      ) : null}
    </>
  );
}
