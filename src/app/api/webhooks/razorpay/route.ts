import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient } from "@/server/admin";
import { razorpayEventToBilling } from "@/server/payments/razorpay";
import { applyBillingEvent } from "@/server/payments/store";
import { logWebhook, type WebhookResult } from "@/server/payments/webhook-log";
import { verifyRazorpaySignature } from "@/server/payments/webhooks";

/**
 * Razorpay webhook. Until the secret and service key exist this answers 503 and changes nothing. After that it
 * verifies the signature on the raw body, then records the event through the database function that stores the event
 * id, applies the change and updates the plan in one transaction: a redelivery is a no-op, and a failure rolls
 * everything back so Razorpay's retry is processed. Events carry Razorpay's own timestamp, so a late event never
 * overwrites newer state.
 */
export async function POST(request: NextRequest) {
  const eventId = request.headers.get("x-razorpay-event-id");
  const seen: { type?: unknown } = {};
  const reply = (result: WebhookResult, status: number, body: Record<string, unknown>) => {
    logWebhook("razorpay", result, status, { type: seen.type, eventId });
    return NextResponse.json(body, { status });
  };

  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
  const admin = createAdminClient();
  if (!secret || !admin) return reply("not_configured", 503, { error: "not_configured" });

  const raw = await request.text();
  if (!verifyRazorpaySignature(raw, request.headers.get("x-razorpay-signature"), secret)) return reply("invalid_signature", 400, { error: "invalid_signature" });

  if (!eventId) return reply("missing_event_id", 400, { error: "missing_event_id" });
  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return reply("invalid_body", 400, { error: "invalid_body" });
  }
  seen.type = (body as { event?: unknown } | null)?.event; // only read after the signature is verified

  const event = razorpayEventToBilling(body, eventId);
  if (!event) return reply("ignored", 200, { ok: true, ignored: true });
  try {
    const outcome = await applyBillingEvent(admin, event);
    return outcome === "duplicate" ? reply("duplicate", 200, { ok: true, duplicate: true }) : reply("applied", 200, { ok: true, outcome });
  } catch {
    return reply("failed", 500, { error: "processing_failed" }); // Razorpay retries
  }
}
