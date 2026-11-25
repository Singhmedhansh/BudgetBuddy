# Environments, migrations and what only the owner can do

Written 25 Nov 2026 on branch `fix/launch-gates`. Nothing here has been run against production.

## 1. The problem this solves

Today there is **one** database (Supabase project `glgpgmptugomfxoteyys`, "Fintrack", Mumbai) and it is production. Every test user, every
experiment and the real service share it, so signed-in flows could not be tested without risking real data. Its migration history also
drifted: only 1–10 are recorded, objects from 11–19 exist without a record, and 20 is not applied.

## 2. Recommended setup (smallest safe one)

| Environment | Database | Vercel | Payments | Purpose |
|---|---|---|---|---|
| **Production** | **new** Supabase project, migrations 1–22 applied from scratch, in a **new Supabase organisation on the Pro plan** | Production env vars | live Razorpay + live PayPal | real customers only |
| **Staging** | the **existing** "Fintrack" project (becomes staging after it is baselined, section 5) | Preview env vars | Razorpay **test** mode + PayPal **sandbox** | all test users, browser journeys, webhook tests |
| Local | in-process Postgres (the vitest suite) and, optionally, Docker + `supabase start` | none | none | unit and database tests |

Why a new organisation: the current organisation is on the Free plan with its two allowed active projects already used (Fintrack and
"Singhmedhansh's Project", which this work does not touch). A third project needs a paid plan. Putting production in its **own** Pro
organisation keeps that project separate from the other product and means only FinTrack is billed.

Why Pro for production: daily backups, no auto-pause, leaked-password protection (a Pro feature), and a support route. Free projects pause
after a week of inactivity and have no backups, which is not acceptable for a service that takes payments.

**Expected cost** (published prices, verify on your Billing page before confirming; they change): Supabase Pro about **US$25 a month**,
which includes about US$10 of compute credit that covers one small database. The staging project stays on the Free organisation at no
cost. Razorpay test mode and PayPal sandbox cost nothing. Sentry has a free developer tier (5,000 errors a month). Vercel is unchanged.
A custom email sender (needed, see below) is free at low volume on most providers.

### Alternatives considered

* **Staging only, keep production where it is.** Cheapest (no new project), but production keeps the migration drift and the history of
  test users, and a clean start is the stronger fix. Acceptable if you would rather not pay yet; the baseline in section 5 still applies.
* **Docker + `supabase start` locally.** Free, good for database work, but it cannot receive Razorpay or PayPal webhooks, so it cannot
  replace staging for the upgrade journeys. Docker is not installed on this machine.
* **Supabase branches.** Need the Pro plan too, and a branch is not a stable address for webhooks.

## 3. Steps (in order)

Things marked **YOU** can only be done by the owner; everything else is done by the commands in section 5.

1. **YOU** Approve this plan (and the monthly cost).
2. **YOU** Create a new Supabase organisation "FinTrack" and upgrade it to Pro. (Dashboard → Organizations → New.)
3. **YOU, or ask me to run it once you approve** Create the project in that organisation: name `fintrack-prod`, region **Mumbai (ap-south-1)**
   (the privacy policy says Mumbai), a strong database password you store in your password manager.
4. **YOU** In the new project: Settings → API → **Exposed schemas**: add `budgetbuddy`. Authentication → Providers: enable **Email**
   (confirmation on) and **Google** (create a Google OAuth client; redirect URI shown by Supabase). Authentication → URL Configuration:
   Site URL `https://getfintrack.online`, redirect URLs `https://getfintrack.online/**`. Authentication → Password security: turn on
   leaked-password protection. Authentication → SMTP: configure a custom sender (the built-in one allows only a few emails an hour).
5. Apply the migrations (section 5), then run `supabase/verify/after-migrations.sql` and confirm it returns **zero rows**.
6. **YOU** In Vercel, set the Production variables for the new project (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`,
   `SUPABASE_SERVICE_ROLE_KEY`) and, only if nothing else shares this project, `BUDGETBUDDY_DELETE_AUTH_USER=true` (it is **not set** on
   Production today, so deleting an account leaves the sign-in record, name and email, in Supabase Auth). Add `NEXT_PUBLIC_SITE_URL`.
7. **YOU** Set the Preview variables to the **staging** project and to Razorpay **test** and PayPal **sandbox** values (list in section 4).
8. **YOU** Connect the Vercel project to the GitHub repository (Settings → Git). Today deployments come from a local folder and cannot be
   tied to a commit; this fixes that for good. Until then deploy with `vercel deploy --build-env BUILD_SHA=$(git rev-parse HEAD)` and the
   commit shows at `/api/health`.
9. **YOU** Razorpay and PayPal test credentials and webhooks (section 4).
10. **YOU** Write the staging project's reference into `FINTRACK_WRITE_ALLOWLIST` on your machine (and CI) so the browser tests may write
    to it. The production reference is refused even if listed.

## 4. Provider setup the owner must do

### Razorpay (test mode first)

1. Dashboard → switch to **Test mode**. Create the two plans (monthly ₹149, yearly ₹1,199) or run `node scripts/billing/create-plans.mjs`
   with the test key. Put their ids in `RAZORPAY_PLAN_ID_ONE_MONTHLY` / `_YEARLY`.
2. Settings → API keys → generate **test** keys (`rzp_test_…`) → `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` (Preview only).
3. Settings → Webhooks → add `https://<staging host>/api/webhooks/razorpay`, set a secret → `RAZORPAY_WEBHOOK_SECRET`.
4. **Enable exactly these 14 events** (checked against Razorpay's current webhook documentation on 25 Nov 2026; the list is in code as
   `RAZORPAY_REQUIRED_EVENTS` and a test fails if the handler drifts from it):

   | Group | Events |
   |---|---|
   | Subscriptions (10) | `subscription.authenticated`, `subscription.activated`, `subscription.charged`, `subscription.pending`, `subscription.halted`, `subscription.paused`, `subscription.resumed`, `subscription.cancelled`, `subscription.completed`, `subscription.updated` |
   | Payments (2) | `payment.captured`, `payment.failed` |
   | Refunds (2) | `refund.created`, `refund.processed` |

   `docs/ai-and-payments.md` records that the live webhook has **only the last four enabled**. That means subscription activation,
   renewal, failure and cancellation currently depend on the daily reconcile job instead of arriving at once. Enable the ten
   `subscription.*` events on the **live** webhook too before charging anyone. Do not enable `refund.failed` / `refund.speed_changed`
   (they are ignored on purpose; an earlier handler would have mistaken `refund.failed` for a refund).
5. The trial authorisation is **₹5** (Razorpay Subscriptions docs: "₹5 (auto refunded)" for a subscription whose first charge is in the
   future, shown for cards and UPI; PayPal takes none). Test cards from Razorpay's Subscriptions test guide: Mastercard `5120 4333 9011 9037`, Visa
   `4628 9499 7226 2986`, any CVV and a future expiry, then choose Success on the test bank page.

### PayPal (sandbox)

1. developer.paypal.com → Apps → create a **sandbox** REST app "FinTrack staging" → `PAYPAL_CLIENT_ID`, `PAYPAL_CLIENT_SECRET`,
   `PAYPAL_ENVIRONMENT=sandbox`.
2. Create the plans with `node scripts/billing/create-plans.mjs` (sandbox) → `PAYPAL_PLAN_ID_ONE_MONTHLY`, `_YEARLY` and the `_TRIAL` pair.
3. Webhooks → `https://<staging host>/api/webhooks/paypal`, events `BILLING.SUBSCRIPTION.*` and `PAYMENT.SALE.COMPLETED` (as in `docs/ai-and-payments.md`; the app re-reads the subscription from PayPal on every event) → `PAYPAL_WEBHOOK_ID`.
4. Sandbox buyer account from the PayPal developer dashboard for the journeys.

### Other variables introduced on this branch

| Variable | Where | What it does |
|---|---|---|
| `SENTRY_DSN`, `NEXT_PUBLIC_SENTRY_DSN` | Production (and Preview if wanted) | error monitoring; **unset = completely off** |
| `RATE_LIMIT_SECRET` | all | key for the one-way hashes in the rate-limit counters (falls back to `FINN_TRY_SECRET` or `RECOVERY_COOKIE_SECRET`; with none, the limits refuse everything) |
| `BUILD_SHA` | deploy command | the commit shown at `/api/health` and in the `X-FinTrack-Build` header |
| `FINTRACK_WRITE_ALLOWLIST` | your machine / CI | non-production Supabase project references the test suites may write to |
| `E2E_APP_SUPABASE_URL` | your machine / CI | when the e2e suite is pointed at a deployment, that deployment's database URL (checked by the write guard) |

### Unused provider keys

Production holds keys for Gemini, Groq, **Mistral, Cloudflare and OpenRouter**. All five are used by the router (see the privacy policy).
The ones to consider removing if you do not want those processors named: **Mistral** and **OpenRouter** (free plans that may use inputs
for training, so they only ever get questions with nothing about the person) and **Cloudflare**. Removing a key removes that processor;
then delete its line from the privacy policy. `AI_PROVIDER_ORDER` is set on Production but its value is write-only, so it could not be read.

## 5. Migration runbook

Migration files are `supabase/migrations/2026…_*.sql` (22 of them), each with a rollback in `supabase/rollback/`. The CLI is
`npx supabase` (needs `supabase init` once to create `supabase/config.toml`, then `supabase login` with your access token).

### A. New production project (clean, nothing to baseline)

```
npx supabase login
npx supabase link --project-ref <NEW_PROD_REF>        # asks for the database password
npx supabase db push --dry-run                          # must list 22 migrations, 20261113000001 … 20261125000022
npx supabase db push
npx supabase migration list                             # Local and Remote columns must match for all 22
psql "<connection string>" -f supabase/verify/after-migrations.sql     # or paste it in the SQL editor: ZERO rows expected
```

### B. Existing project → staging (1–10 recorded, 11–19 present but unrecorded, 20–22 absent)

1. **Back up first.** The Free plan has no backups: `pg_dump "<connection string>" -Fc -f fintrack-staging-2026-11-25.dump`.
2. **Prove 11–19 really are there** (read-only; each returns a row):
   ```sql
   select 11 as m, count(*) from information_schema.columns where table_schema='budgetbuddy' and table_name='ai_usage' and column_name='error_kind'
   union all select 12, count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='budgetbuddy' and p.proname='billing_apply_event'
   union all select 13, count(*) from pg_class where relname='billing_coupons'
   union all select 14, count(*) from pg_class where relname='finn_conversations'
   union all select 15, count(*) from information_schema.columns where table_schema='budgetbuddy' and table_name='finn_messages' and column_name='feedback'
   union all select 16, count(*) from pg_class where relname='whatsapp_links'
   union all select 17, count(*) from information_schema.role_table_grants where grantee='service_role' and table_name='finn_prefs'
   union all select 18, count(*) from pg_class where relname='finn_answer_cache'
   union all select 19, count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='budgetbuddy' and p.proname='ai_reserve_window';
   ```
   Every count must be at least 1. If any is 0, do **not** mark that migration applied; run it instead.
3. **Mark 11–19 as already applied** (this records history, it runs no SQL):
   ```
   npx supabase link --project-ref glgpgmptugomfxoteyys
   npx supabase migration repair --status applied 20261118000011 20261118000012 20261122000013 20261123000014 20261123000015 20261124000016 20261124000017 20261124000018 20261125000019
   npx supabase migration list      # 1–19 now match; 20, 21, 22 show Local only
   ```
4. **Apply 20, 21, 22:** `npx supabase db push --dry-run` must list exactly `20261125000020`, `…021`, `…022`; then `npx supabase db push`.
5. Run `supabase/verify/after-migrations.sql`: zero rows.
6. Roll back one step if needed: run the matching file in `supabase/rollback/` (22 first, then 21, then 20). `src/db/rollback.test.ts`
   proves the order on a scratch database.

### C. Deploy order for migrations 21 and 22 (important)

The new code calls `ai_reserve_window_for` / `ai_settle_for` (21) and `rate_limit_hit` (22); the old code called functions that 21 closes.
So Finn is unavailable for the minutes between the two steps whichever goes first (it refuses safely: "not ready"). Do it off-peak:
apply the migrations, then deploy the build immediately. Nothing else is affected: 21 and 22 change no existing data.

### D. After any migration

Run `supabase/verify/after-migrations.sql` and the security advisor (Dashboard → Advisors); `rate_limits`, `finn_answer_cache`,
`platform_admins`, `payment_events`, `whatsapp_seen` and `help_feedback` correctly show "RLS enabled, no policy" (server-only tables).

## 6. What was done without any of the above

Everything in Phase 1 of the brief runs in the in-process database and in unit tests; nothing was written to a hosted database.
