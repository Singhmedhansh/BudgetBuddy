import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { TRIAL_DAYS } from "@/config/plans";
import { captureProductEvent } from "@/server/posthog";
import { createAdminClient } from "@/server/admin";
import { billingEnabled, dodoConfig } from "@/server/payments/config";
import { createDodoCheckout } from "@/server/payments/dodo";
import { billingFailure, currentUser, INTERVALS, sameOrigin } from "@/server/payments/http";
import { insertPending, reservePending, trialEligible } from "@/server/payments/store";
import { BillingError } from "@/server/payments/types";
import { siteUrl } from "@/server/site-url";

/**
 * Step 1 of paying with Dodo Payments. Opens a checkout session on the server for FinTrack One, in rupees (UPI and Indian cards)
 * or dollars (cards), and returns Dodo's own page. A first-time subscriber gets the standard free trial unless they choose to
 * start now. Nothing is granted here: access is decided from Dodo's record, in the return route and the webhook.
 */
export async function POST(request: NextRequest) {
  try {
    if (!billingEnabled()) throw new BillingError("billing_disabled", 503);
    if (!sameOrigin(request)) throw new BillingError("invalid_request", 403);
    const session = await currentUser();
    if (!session) return NextResponse.json({ error: "signed_out" }, { status: 401 });
    const cfg = dodoConfig();
    const admin = createAdminClient();
    if (!cfg || !admin) throw new BillingError("not_configured", 503);
    const body = z.object({ interval: z.enum(INTERVALS), currency: z.enum(["INR", "USD"]), startNow: z.boolean().optional() }).safeParse(await request.json().catch(() => null));
    if (!body.success) throw new BillingError("invalid_request");
    const { interval, currency } = body.data;

    const { existing } = await reservePending(admin, { userId: session.user.id, provider: "dodo", interval });
    // An unfinished Dodo checkout is not reused: a fresh session is cheap, and the old one simply lapses.
    if (existing) await admin.from("billing_subscriptions").update({ status: "expired" }).eq("id", existing.id);
    // Any other unfinished Dodo checkout of theirs lapses too, whatever its period, so a later subscription is tied to this one.
    await admin.from("billing_subscriptions").update({ status: "expired" }).eq("user_id", session.user.id).eq("provider", "dodo").eq("status", "pending").like("provider_subscription_id", "cks_%");
    const trialDays = body.data.startNow === true ? 0 : (await trialEligible(admin, session.user.id)) ? TRIAL_DAYS : 0;

    const origin = await siteUrl();
    const created = await createDodoCheckout(cfg, admin, {
      interval,
      currency,
      userId: session.user.id,
      email: session.user.email ?? null,
      trialDays,
      returnUrl: `${origin}/api/billing/dodo/return`,
      cancelUrl: `${origin}/app/checkout?checkout=cancelled`,
    });
    captureProductEvent("checkout started", session.user.id);
    await insertPending(admin, { userId: session.user.id, provider: "dodo", providerSubscriptionId: created.sessionId, interval, amountMinor: created.amountMinor, currency: created.currency, trialDays });
    return NextResponse.json({ checkoutUrl: created.checkoutUrl, trial: trialDays > 0, trialDays, testMode: cfg.mode === "test" });
  } catch (e) {
    return billingFailure(e);
  }
}
