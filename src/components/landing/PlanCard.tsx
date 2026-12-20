import Link from "next/link";
import { formatPrice, PLANS, priceFor, TRIAL_DAYS, type Plan } from "@/config/plans";
import { formatMoney } from "@/domain/money";

const ONE = PLANS.find((p) => p.id === "pro")!;
export const YEARLY_INR = formatPrice(priceFor(ONE, "year")!);
export const YEARLY_USD = formatPrice(priceFor(ONE, "year", "USD")!);
export const MONTHLY_INR = formatPrice(priceFor(ONE, "month")!);
export const MONTHLY_USD = formatPrice(priceFor(ONE, "month", "USD")!);
export const TRIAL_CTA = `Start your ${TRIAL_DAYS}-day free trial`;

const rupees = (minor: number) => formatMoney(minor, "INR", "en-IN").replace(/\.00$/, "");

export function PlanCard({ plan, featured, heading: Heading = "h3" }: { plan: Plan; featured?: boolean; heading?: "h2" | "h3" }) {
  const monthly = priceFor(plan, "month");
  const trial = plan.id === "pro";
  return (
    <div className={`relative h-full rounded-2xl border bg-surface p-7 transition-shadow hover:shadow-card ${featured ? "border-primary shadow-card ring-1 ring-primary" : "border-line-strong"}`}>
      {featured ? <span className="absolute -top-3 left-7 rounded-full bg-primary px-3 py-0.5 text-xs font-semibold text-primary-fg">Most capable</span> : null}
      <Heading className="text-lg font-semibold">{plan.name}</Heading>
      <p className="mt-1 text-sm text-muted">{plan.summary}</p>
      {trial ? (
        <>
          <p className="num mt-6 text-4xl font-semibold tracking-tight">
            {TRIAL_DAYS} days free
          </p>
          <p className="num mt-1 text-sm text-muted">
            then {MONTHLY_USD} a month or {YEARLY_USD} a year ({MONTHLY_INR} or {YEARLY_INR} in India), billed automatically unless you cancel first. Or skip the trial, pay today and start straight away.
          </p>
        </>
      ) : (
        <>
          <p className="num mt-6 text-4xl font-semibold tracking-tight">
            {(monthly?.amountMinor ?? 0) === 0 ? "Free" : rupees(monthly!.amountMinor)}
            {(monthly?.amountMinor ?? 0) === 0 ? null : <span className="text-sm font-normal text-muted"> / month</span>}
          </p>
          <p className="mt-1 text-sm text-muted">No card needed</p>
        </>
      )}
      <ul className="mt-6 space-y-2.5 border-t border-line pt-6 text-sm">
        {plan.features.map((f) => (
          <li key={f} className="flex gap-3">
            <span aria-hidden className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
            {f}
          </li>
        ))}
      </ul>
      <Link href="/signup" className={`mt-7 grid min-h-11 place-items-center rounded-full text-sm font-semibold transition-colors ${featured ? "bg-primary text-primary-fg hover:bg-primary-hover" : "border border-line-strong hover:border-primary"}`}>
        {trial ? TRIAL_CTA : "Start free"}
      </Link>
    </div>
  );
}
