import { dodoConfig, paypalConfig, razorpayConfig, type DodoConfig, type PaypalConfig, type RazorpayConfig } from "./config";
import { cancelDodoSubscription, getDodoSubscription } from "./dodo";
import { getPaypalSubscription, cancelPaypalSubscription } from "./paypal";
import { getRazorpaySubscription, cancelRazorpaySubscription } from "./razorpay";
import { applyBillingEvent, type Admin, type SubscriptionRow } from "./store";
import { BillingError } from "./types";

/** Subscription states that can still take money: waiting for a first payment, running, or being retried after a failed renewal. */
export const CHARGEABLE_STATUSES = ["pending", "active", "past_due"] as const;

export type StopOutcome = { ok: true; stopped: number } | { ok: false; reason: "not_configured" | "provider_error" };

/** Provider states in which nothing can be charged any more, or never could be (a checkout nobody approved). */
const RAZORPAY_NOTHING_TO_STOP = new Set(["created", "cancelled", "completed", "expired"]);
const PAYPAL_NOTHING_TO_STOP = new Set(["APPROVAL_PENDING", "CANCELLED", "EXPIRED"]);

/**
 * Stops every subscription that could still charge this person, at the payment provider, before their account is deleted.
 * A subscription is only counted as handled once the provider has confirmed that nothing more will be charged (it was
 * cancelled now, was already cancelled, or never started). Any other outcome returns `ok: false`, and the caller must
 * not delete anything: deleting the account would leave a subscription that keeps charging with nobody able to cancel it.
 *
 * Deletion is not the same as "cancel at the end of the period": nothing is refunded here, but no further charge may happen.
 * A one-time prepaid order (`order_…`) never renews, so it needs no provider call.
 */
export async function stopSubscriptionsForDeletion(admin: Admin, userId: string, opts: { fetcher?: typeof fetch; now?: Date; razorpay?: RazorpayConfig | null; paypal?: PaypalConfig | null; dodo?: DodoConfig | null } = {}): Promise<StopOutcome> {
  const { fetcher, now = new Date() } = opts;
  const { data, error } = await admin.from("billing_subscriptions").select("*").eq("user_id", userId).in("status", [...CHARGEABLE_STATUSES]);
  if (error) return { ok: false, reason: "provider_error" };
  const rows = ((data ?? []) as SubscriptionRow[]).filter((r) => !(r.provider === "razorpay" && r.provider_subscription_id.startsWith("order_")));
  let stopped = 0;
  for (const row of rows) {
    try {
      let didCancel = false;
      if (row.provider === "razorpay") {
        const cfg = opts.razorpay !== undefined ? opts.razorpay : razorpayConfig();
        if (!cfg) return { ok: false, reason: "not_configured" };
        const live = await getRazorpaySubscription(cfg, row.provider_subscription_id, fetcher).catch((e) => {
          if (e instanceof BillingError && e.code === "not_found") return null; // Razorpay has no such subscription: nothing can charge
          throw e;
        });
        if (live && !RAZORPAY_NOTHING_TO_STOP.has(live.status)) {
          await cancelRazorpaySubscription(cfg, row.provider_subscription_id, fetcher, { immediately: true });
          didCancel = true;
        }
      } else if (row.provider === "dodo") {
        // A checkout that never became a subscription (cks_…) cannot charge anyone.
        if (row.provider_subscription_id.startsWith("sub_")) {
          const cfg = opts.dodo !== undefined ? opts.dodo : dodoConfig();
          if (!cfg) return { ok: false, reason: "not_configured" };
          const live = await getDodoSubscription(cfg, row.provider_subscription_id, fetcher).catch((e) => {
            if (e instanceof BillingError && e.code === "not_found") return null;
            throw e;
          });
          if (live && !["cancelled", "expired", "failed"].includes(live.status) && !live.cancel_at_next_billing_date) {
            await cancelDodoSubscription(cfg, row.provider_subscription_id, fetcher);
            didCancel = true;
          }
        }
      } else {
        const cfg = opts.paypal !== undefined ? opts.paypal : paypalConfig();
        if (!cfg) return { ok: false, reason: "not_configured" };
        const live = await getPaypalSubscription(cfg, row.provider_subscription_id, fetcher).catch((e) => {
          if (e instanceof BillingError && e.code === "not_found") return null;
          throw e;
        });
        if (live && !PAYPAL_NOTHING_TO_STOP.has(live.status)) {
          await cancelPaypalSubscription(cfg, row.provider_subscription_id, fetcher);
          didCancel = true;
        }
      }
      if (didCancel) stopped++;
      // Keep our own record in step. The provider has already stopped charging; if this write fails its cancellation webhook will
      // say the same thing, so it is not a reason to refuse the deletion.
      await applyBillingEvent(admin, {
        provider: row.provider,
        eventId: `delete:${row.provider_subscription_id}:${now.getTime()}`,
        eventType: "user.account_deleted",
        eventAt: now,
        userId: row.user_id,
        payment: null,
        subscription: { provider_subscription_id: row.provider_subscription_id, status: row.status === "pending" ? "expired" : "canceled", cancel_at_period_end: true, canceled_at: now.toISOString() },
      }).catch(() => undefined);
    } catch {
      return { ok: false, reason: "provider_error" };
    }
  }
  return { ok: true, stopped };
}
