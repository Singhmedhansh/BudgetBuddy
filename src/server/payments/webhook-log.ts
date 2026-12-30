/**
 * One log line per webhook delivery, so a webhook that never arrives (or arrives and is refused) is visible in the
 * Vercel logs: search for `billing.webhook`. The line holds only the provider, what we did with it, the HTTP status and
 * the provider's own event type and event id. It never holds a name, an email, an amount, a payload or a secret.
 */
export type WebhookResult =
  | "not_configured"
  | "invalid_signature"
  | "invalid_body"
  | "missing_event_id"
  | "ignored"
  | "duplicate"
  | "applied"
  | "rejected"
  | "failed";

/** Provider event types are short upper/lower-case dotted names. Anything else is cut, so a hostile body cannot fill the log. */
const safeType = (t: unknown) => (typeof t === "string" && /^[A-Za-z0-9._-]{1,80}$/.test(t) ? t : undefined);

export function logWebhook(provider: "razorpay" | "paypal" | "dodo", result: WebhookResult, status: number, detail: { type?: unknown; eventId?: unknown } = {}): void {
  const eventId = typeof detail.eventId === "string" && /^[A-Za-z0-9._:-]{1,80}$/.test(detail.eventId) ? detail.eventId : undefined;
  const line = JSON.stringify({ event: "billing.webhook", provider, result, status, type: safeType(detail.type), eventId });
  if (status >= 500 || result === "invalid_signature") console.warn(line);
  else console.info(line);
}
