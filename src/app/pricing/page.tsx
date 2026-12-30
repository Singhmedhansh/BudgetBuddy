import type { Metadata } from "next";
import Link from "next/link";
import { MONTHLY_INR, MONTHLY_USD, PlanCard, YEARLY_INR, YEARLY_USD } from "@/components/landing/PlanCard";
import { PublicPage } from "@/components/landing/PublicPage";
import { AUTH_CHARGE_INR, PLANS, TRIAL_DAYS } from "@/config/plans";
import { staticPageMetadata } from "@/config/seo";
import { billingEnabled } from "@/server/payments/config";

/** BILLING_ENABLED=false launches with FinTrack Free only. This page is built ahead of time, so changing the setting needs a redeploy. */
const BILLING_ON = billingEnabled();
export const metadata: Metadata = BILLING_ON ? staticPageMetadata("pricing") : { ...staticPageMetadata("pricing"), description: "FinTrack Free costs nothing. Paid plans are not available yet." };

const QUESTIONS = [
  { q: "What does FinTrack One cost?", a: `${MONTHLY_INR} a month or ${YEARLY_INR} a year in India, and ${MONTHLY_USD} a month or ${YEARLY_USD} a year elsewhere.` },
  { q: `How does the ${TRIAL_DAYS}-day free trial work?`, a: `You add a payment method (card, UPI or PayPal) and nothing is charged for the plan that day. When the ${TRIAL_DAYS} days end you are charged automatically for the plan you chose. Cancel before then in Settings, Plan and billing, and you are not charged.` },
  { q: "Is anything taken when the trial starts?", a: `If you pay through Razorpay in India, it takes a ₹${AUTH_CHARGE_INR} authorisation to set up your card or UPI autopay and refunds it automatically. PayPal takes none. With Dodo Payments, its checkout page shows anything it needs before you confirm.` },
  { q: "Is recording what I spend limited?", a: "No. Telling Finn what you spent never counts against your message allowance, on either plan." },
];

export default function PricingPage() {
  const questions = BILLING_ON ? QUESTIONS : QUESTIONS.filter((f) => f.q.startsWith("Is recording"));
  return (
    <PublicPage width="max-w-4xl">
      <h1 className="text-3xl font-semibold tracking-tight">Pricing</h1>
      <p className="mt-2 max-w-[60ch] text-muted">
        {BILLING_ON
          ? `Start with FinTrack Free, or try FinTrack One free for ${TRIAL_DAYS} days. If you do nothing, FinTrack One continues on the plan you chose when the trial ends. Cancel before then and you pay nothing.`
          : "FinTrack Free is available now. Paid plans are not available yet."}
      </p>
      <div className={`mt-10 grid gap-6 ${BILLING_ON ? "md:grid-cols-2" : "max-w-md"}`}>
        {PLANS.filter((p) => BILLING_ON || p.id === "free").map((p, i) => (
          <PlanCard key={p.id} plan={p} featured={i === 1} heading="h2" />
        ))}
      </div>
      <div className="mt-12 space-y-6">
        {questions.map((f) => (
          <section key={f.q}>
            <h2 className="text-lg font-semibold">{f.q}</h2>
            <p className="mt-2 max-w-[65ch] text-sm leading-relaxed text-muted">{f.a}</p>
          </section>
        ))}
      </div>
      <p className="mt-10 text-sm text-muted">
        The full terms are in <Link href="/legal/billing" className="font-medium text-primary hover:underline">Pricing and billing</Link> and the <Link href="/legal/refunds" className="font-medium text-primary hover:underline">Refund policy</Link>.
      </p>
    </PublicPage>
  );
}
