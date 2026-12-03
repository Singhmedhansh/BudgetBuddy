#!/usr/bin/env node
/**
 * Checks that the two payment webhook endpoints are reachable and refuse a delivery that is not properly signed.
 * It needs no secrets and changes nothing: it sends a made-up, unsigned event and expects a refusal.
 *
 *   node scripts/billing/check-webhooks.mjs                       # https://getfintrack.online
 *   node scripts/billing/check-webhooks.mjs https://staging.example.com
 *
 * Result per provider:
 *   PASS  400  the endpoint is live, configured, and rejected the unsigned event
 *   WARN  503  the endpoint is live but not configured (the webhook secret or webhook id is missing in that environment)
 *   FAIL  anything else (404 = wrong URL or not deployed; 200 = the endpoint ACCEPTED an unsigned event, a security problem;
 *        5xx other than 503, or no answer = the endpoint is broken)
 * Exit code 0 only when both pass.
 */
const base = (process.argv[2] ?? "https://getfintrack.online").replace(/\/+$/, "");

const checks = [
  {
    name: "Razorpay",
    path: "/api/webhooks/razorpay",
    headers: { "x-razorpay-signature": "0".repeat(64), "x-razorpay-event-id": "evt_check_webhooks" },
    body: JSON.stringify({ event: "subscription.activated", payload: {} }),
  },
  {
    name: "PayPal",
    path: "/api/webhooks/paypal",
    headers: {
      "paypal-auth-algo": "SHA256withRSA",
      "paypal-cert-url": "https://api.paypal.com/v1/notifications/certs/CERT-check-webhooks",
      "paypal-transmission-id": "check-webhooks",
      "paypal-transmission-sig": "AAAA",
      "paypal-transmission-time": new Date().toISOString(),
    },
    body: JSON.stringify({ id: "WH-check-webhooks", event_type: "BILLING.SUBSCRIPTION.ACTIVATED", resource: { id: "I-CHECKWEBHOOKS" } }),
  },
];

let failed = 0;
for (const c of checks) {
  const url = base + c.path;
  let line;
  try {
    const res = await fetch(url, { method: "POST", headers: { "content-type": "application/json", ...c.headers }, body: c.body, signal: AbortSignal.timeout(20_000) });
    if (res.status === 400) line = `PASS  400  ${c.name}: live, configured, and it rejected an unsigned event`;
    else if (res.status === 503) line = `WARN  503  ${c.name}: live but NOT configured here (webhook secret / webhook id is not set in this environment)`;
    else if (res.status === 200) line = `FAIL  200  ${c.name}: the endpoint ACCEPTED an unsigned event. Do not take payments until this is fixed`;
    else if (res.status === 404) line = `FAIL  404  ${c.name}: no such route at ${url} (wrong host, or this build does not have it)`;
    else line = `FAIL  ${res.status}  ${c.name}: unexpected answer`;
    if (res.status !== 400) failed++;
  } catch (e) {
    line = `FAIL  ---  ${c.name}: no answer from ${url} (${e instanceof Error ? e.name : "error"})`;
    failed++;
  }
  console.log(line);
}
// A GET must not be handled as a delivery.
for (const c of checks) {
  try {
    const res = await fetch(base + c.path, { method: "GET", signal: AbortSignal.timeout(20_000) });
    console.log(`${res.status === 405 ? "PASS" : "WARN"}  ${res.status}  ${c.name}: GET is ${res.status === 405 ? "refused (405)" : "answered with " + res.status + " (expected 405)"}`);
  } catch {
    console.log(`WARN  ---  ${c.name}: GET got no answer`);
  }
}
console.log(failed === 0 ? "\nBoth endpoints answer and reject bad signatures." : "\nSomething needs attention (see above).");
console.log("Note: this proves the endpoint and the secret exist. It cannot prove the provider dashboard is sending events to this URL; for that see docs/payments-end-to-end-test.md.");
process.exit(failed === 0 ? 0 : 1);
