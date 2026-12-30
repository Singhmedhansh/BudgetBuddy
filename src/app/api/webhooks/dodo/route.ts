import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient } from "@/server/admin";
import { dodoConfig } from "@/server/payments/config";
import { dodoEventTarget, dodoPaymentPatch, getDodoPayment, linkDodoSubscription, syncDodoSubscription, verifyDodoWebhook } from "@/server/payments/dodo";
import { applyBillingEvent, audit, findSubscription, subscriptionForPayment } from "@/server/payments/store";
import { BillingError } from "@/server/payments/types";
import { logWebhook, type WebhookResult } from "@/server/payments/webhook-log";

/**
 * Dodo Payments webhook (Standard Webhooks signature). The event only says which subscription or payment changed: what is recorded
 * is Dodo's own record, read again by the server and checked against the row on record. Each delivery id is stored once, so a
 * redelivery changes nothing. The Dodo account is shared with AI Compass, so events for its sales arrive here too: they match no
 * FinTrack subscription and are stored once and ignored.
 */
export async function POST(request: NextRequest) {
  const seen: { type?: unknown; eventId?: unknown } = {};
  const reply = (result: WebhookResult, status: number, body: Record<string, unknown>) => {
    logWebhook("dodo", result, status, seen);
    return NextResponse.json(body, { status });
  };

  const cfg = dodoConfig();
  const admin = createAdminClient();
  if (!cfg?.webhookKey || !admin) return reply("not_configured", 503, { error: "not_configured" });

  const raw = await request.text();
  if (!verifyDodoWebhook(cfg.webhookKey, raw, request.headers)) return reply("invalid_signature", 400, { error: "invalid_signature" });
  let event: { type?: string };
  try {
    event = JSON.parse(raw);
  } catch {
    return reply("invalid_body", 400, { error: "invalid_body" });
  }
  const eventId = request.headers.get("webhook-id") ?? "";
  seen.type = event.type;
  seen.eventId = eventId;
  if (!eventId || !event.type) return reply("invalid_body", 400, { error: "invalid_body" });

  try {
    const target = dodoEventTarget(event);
    // Re-read the payment: its subscription, amount and status come from Dodo, not from the delivery.
    const payment = target.paymentId ? await getDodoPayment(cfg, target.paymentId).catch((e) => (e instanceof BillingError && e.code === "not_found" ? null : Promise.reject(e))) : null;
    const subId = target.subscriptionId ?? payment?.subscription_id ?? null;
    let row = subId ? await findSubscription(admin, "dodo", subId) : null;
    if (!row && payment) row = await subscriptionForPayment(admin, "dodo", payment.payment_id);
    // A first event can come before the person is back on FinTrack: tie it to their checkout if Dodo carried our note of them.
    if (!row && subId && target.userNote && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(target.userNote)) {
      const { data: u } = await admin.auth.admin.getUserById(target.userNote).catch(() => ({ data: { user: null } }));
      if (u?.user) row = await linkDodoSubscription(cfg, admin, { userId: u.user.id, email: u.user.email ?? null, subscriptionId: subId });
    }
    if (!row || !row.user_id) {
      await applyBillingEvent(admin, { provider: "dodo", eventId, eventType: event.type, eventAt: new Date(), userId: null, subscription: null, payment: null });
      return reply("ignored", 200, { ok: true });
    }
    const ev = await syncDodoSubscription(cfg, admin, row, { eventId, eventType: event.type }, { payment: payment ? dodoPaymentPatch(payment) : null });
    const outcome = await applyBillingEvent(admin, ev);
    return reply(outcome === "duplicate" ? "duplicate" : "applied", 200, { ok: true, outcome });
  } catch (e) {
    if (e instanceof BillingError && ["amount_mismatch", "plan_mismatch", "owner_mismatch"].includes(e.code)) {
      await audit(admin, { userId: null, provider: "dodo", actor: "webhook", action: "webhook_rejected", detail: { event_id: eventId, reason: e.code } });
      return reply("rejected", 200, { ok: true, rejected: e.code });
    }
    return reply("failed", 500, { error: "processing_failed" }); // Dodo retries
  }
}
