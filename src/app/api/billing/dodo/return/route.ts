import { NextResponse, type NextRequest } from "next/server";
import { captureProductEvent } from "@/server/posthog";
import { createAdminClient } from "@/server/admin";
import { dodoConfig } from "@/server/payments/config";
import { DODO_SUBSCRIPTION_RE, linkDodoSubscription, syncDodoSubscription } from "@/server/payments/dodo";
import { currentUser } from "@/server/payments/http";
import { applyBillingEvent, audit } from "@/server/payments/store";
import { BillingError } from "@/server/payments/types";

/**
 * Where Dodo sends the person after checkout, with ?subscription_id=…&status=…. The query string is only a pointer: the server
 * reads the subscription from Dodo, ties it to the checkout this signed-in person started, checks product and currency, and only
 * then records it.
 */
export async function GET(request: NextRequest) {
  const done = (state: string) => NextResponse.redirect(new URL(`/app/billing?checkout=${state}`, request.nextUrl.origin));
  const id = request.nextUrl.searchParams.get("subscription_id") ?? "";
  if (!DODO_SUBSCRIPTION_RE.test(id)) return done(request.nextUrl.searchParams.get("status") === "cancelled" ? "cancelled" : "failed");
  const session = await currentUser();
  if (!session) return NextResponse.redirect(new URL(`/login?next=${encodeURIComponent("/app/billing")}`, request.nextUrl.origin));
  const cfg = dodoConfig();
  const admin = createAdminClient();
  if (!cfg || !admin) return done("failed");
  try {
    const row = await linkDodoSubscription(cfg, admin, { userId: session.user.id, email: session.user.email ?? null, subscriptionId: id });
    if (!row) {
      await audit(admin, { userId: session.user.id, provider: "dodo", actor: "checkout", action: "verification_failed", detail: { reason: "not_linked", subscription: id } });
      // The webhook may still tie it up a moment later; the billing page says the payment is being confirmed.
      return done("pending");
    }
    const event = await syncDodoSubscription(cfg, admin, row, { eventId: `return:${id}:${Math.floor(Date.now() / 60_000)}`, eventType: "checkout.returned" });
    await applyBillingEvent(admin, event);
    captureProductEvent("checkout returned", session.user.id);
    return done(event.subscription?.status === "active" ? "success" : event.subscription?.status === "pending" ? "pending" : "failed");
  } catch (e) {
    if (e instanceof BillingError && e.code !== "provider_error") await audit(admin, { userId: session.user.id, provider: "dodo", actor: "checkout", action: "verification_failed", detail: { reason: e.code, subscription: id } });
    return done(e instanceof BillingError && e.code === "provider_error" ? "pending" : "failed");
  }
}
