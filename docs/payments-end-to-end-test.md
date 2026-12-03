# Payments: webhooks, and one real end-to-end test on each provider

Written 3 Dec 2026 for the Product Hunt launch. Nothing here has been run against a live card: the steps are for you to follow.

## 1. Why nothing has completed

Facts from the 3 Dec audit (read-only): zero payments ever completed, zero webhook events ever arrived, five subscriptions (three Razorpay,
two PayPal) have sat at "pending" since 24 Nov. Checked today with `scripts/billing/check-webhooks.mjs`: both webhook endpoints are live on
getfintrack.online, both have their secret or webhook id set, and both reject an unsigned event. So the endpoints are not the problem.
What is left, in order of likelihood:

1. **Nobody has finished a checkout.** A webhook only fires after a customer completes something. Five abandoned checkouts produce no
   completed payment and no `subscription.activated`. This alone explains "zero payments, zero events".
2. **The Razorpay dashboard only sends four event types.** `docs/ai-and-payments.md` records the live webhook with `payment.captured`,
   `payment.failed`, `refund.created`, `refund.processed` and **none** of the ten `subscription.*` events. A subscription trial starts with
   `subscription.authenticated` and then `subscription.activated`; neither would arrive. The return page and the daily job re-read Razorpay,
   so a customer would still be activated, but late. Fix: section 2.
3. **PayPal's list of event types is unknown.** The older docs list only `BILLING.SUBSCRIPTION.*` and `PAYMENT.SALE.COMPLETED`, which misses
   refunds and declines. Check it against section 2.

## 2. Webhook URLs and the events to switch on

Both URLs are on the production host, `POST` only (a `GET` answers 405).

### Razorpay: `https://getfintrack.online/api/webhooks/razorpay`

Dashboard → Settings → Webhooks → the FinTrack webhook → Edit. The **secret** must be the same value as `RAZORPAY_WEBHOOK_SECRET` in Vercel.
Switch on exactly these 14 events (the list lives in code as `RAZORPAY_REQUIRED_EVENTS`; a test fails if code and list drift):

| Group | Events |
|---|---|
| Subscriptions (10) | `subscription.authenticated`, `subscription.activated`, `subscription.charged`, `subscription.pending`, `subscription.halted`, `subscription.paused`, `subscription.resumed`, `subscription.cancelled`, `subscription.completed`, `subscription.updated` |
| Payments (2) | `payment.captured`, `payment.failed` |
| Refunds (2) | `refund.created`, `refund.processed` |

### PayPal: `https://getfintrack.online/api/webhooks/paypal`

Developer dashboard → Apps & Credentials → **Live** → the FinTrack app → Webhooks. The **Webhook ID** shown there must be the value of
`PAYPAL_WEBHOOK_ID` in Vercel. Switch on exactly these 13 event types (in code as `PAYPAL_REQUIRED_EVENTS`):

| Group | Events |
|---|---|
| Subscriptions (8) | `BILLING.SUBSCRIPTION.CREATED`, `.ACTIVATED`, `.UPDATED`, `.EXPIRED`, `.CANCELLED`, `.SUSPENDED`, `.RE-ACTIVATED`, `.PAYMENT.FAILED` |
| Payments (5) | `PAYMENT.SALE.COMPLETED`, `.DENIED`, `.PENDING`, `.REFUNDED`, `.REVERSED` |

The app never trusts the event body: it uses the event only to find the subscription, then asks PayPal for the subscription's current state.

### Check that the endpoints answer

```
node scripts/billing/check-webhooks.mjs                 # production
node scripts/billing/check-webhooks.mjs https://<other host>
```
`PASS 400` means live, configured and rejecting an unsigned event. `WARN 503` means the secret or webhook id is missing in that environment.
It cannot prove the provider is *sending* to the URL. Both dashboards have a "send test webhook" or "recent deliveries" view; use it after
any change, and look in Vercel logs for the line `billing.webhook` (one JSON line per delivery: provider, result, status, event type, event id,
no personal data). A delivery that never appears there never reached us.

## 3. Launch with payments off, if you prefer

`BILLING_ENABLED=false` in Vercel (Production), then redeploy: pricing and the home page show Free only, trial and upgrade buttons are gone,
Finn offers no upgrade, and checkout answers "Paid plans are not available yet." Existing payers still see and cancel their plan. Remove the
variable or set it to `true` to turn paid plans back on. Do this *instead of* section 4 if you want to launch before the first live test.

## 4. One real end-to-end test per provider

Use your own account. Run section 2 first, then the endpoint check. Keep the Vercel log view open and filter for `billing.webhook`.
The live providers move real money: Razorpay takes ₹5 (refunded automatically); PayPal's plan has no trial in this build unless the
`..._TRIAL` plan ids are set in Vercel, so a PayPal test pays $2.99 and you refund it by hand at the end.

### Razorpay (card or UPI autopay), start a trial

1. Sign in as a test account on getfintrack.online (not your owner account, so the plan switch is easy to see). Settings → Plan and billing →
   Choose a plan → Razorpay → monthly → **Start your 5-day free trial** → pay the ₹5 authorisation.
2. **Webhook arrived:** in Vercel logs you should see `subscription.authenticated`, then `payment.captured` for the ₹5, then a `refund.created`
   and `refund.processed`. In Razorpay's webhook view each shows *delivered, 200*.
3. **Access is on:** the app shows FinTrack One with a trial end date five days away; the Forecast page opens; Finn's allowance reads 50 per 5 hours.
4. **Cancel:** Settings → Plan and billing → Cancel. Expect `subscription.cancelled`; the page says it will not renew and access runs to the trial end.
5. **Authorisation refunded:** Razorpay Dashboard → Transactions → Refunds shows the ₹5 as processed (it can take a few minutes to a few days to reach the card). Nothing else should be charged: Payments shows one captured ₹5 and one refund of ₹5.
6. Confirm the database agrees (read-only): the subscription's status is `canceled`, `started_at` is set, and the audit table has the checkout and cancel rows.

### PayPal, pay today (no trial plan configured)

1. Sign in as a test account. Choose a plan → PayPal → monthly → continue to PayPal, approve with your own PayPal account.
2. **Webhook arrived:** `BILLING.SUBSCRIPTION.ACTIVATED`, then `PAYMENT.SALE.COMPLETED`, each *delivered, 200* in PayPal's webhook events.
3. **Access is on:** FinTrack One is active until about a month ahead; billing history lists the $2.99 payment with an invoice link.
4. **Cancel:** Plan and billing → Cancel. Expect `BILLING.SUBSCRIPTION.CANCELLED`. Access runs to the paid-through date.
5. **Refund:** the app does not refund. In PayPal, refund the $2.99 sale yourself; expect `PAYMENT.SALE.REFUNDED`, and the billing history to mark the payment refunded. (If the trial plan ids are set, the same steps apply with no charge at the start and nothing to refund.)

### If a step fails

* No log line at all: the provider is not sending to this URL, or the event type is not switched on (section 2).
* `invalid_signature`: the secret or webhook id in Vercel does not match the dashboard's.
* `applied` but no plan change: read the subscription row and the audit rows before changing anything.
* The daily job (03:00 UTC) re-reads every live subscription from both providers, so a missed webhook is repaired within a day, and it now expires any checkout left pending for 24 hours.
