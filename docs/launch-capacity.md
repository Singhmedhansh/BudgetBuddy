# What happens at 50 and 500 new users in an hour

Written 3 Dec 2026 from the code and the production variable names (values never read). Anything marked **unverified** is not something the code or
a read-only check can prove.

## What is in place

| Control | Value | Where |
|---|---|---|
| Finn, Free plan | 20 messages per 5 hours, 40 a day, 5 a minute, 600,000 tokens a month; recording ("400 on food") is free and never calls a model | `AI_ALLOWANCE` in `src/config/plans.ts` |
| Home-page "Try Finn" | 2 tries per browser; 6 a day per address; 5 per cookie id; **400 a day for the whole site**. A failed model call does not use a try. Limiter fails closed | `src/server/ai/finn-try.ts` |
| Support form | 5 an hour and 15 a day per address (new), 3 an hour per email, 50 per 10 minutes overall; Turnstile when keys are set (new) | `src/app/contact/actions.ts`, migration 5 |
| Help feedback | 20 an hour per address (new), 200 an hour overall | `src/app/help/actions.ts`, migration 5 |
| Providers, in production | Gemini, Groq, OpenRouter (2 keys), Mistral (1), Cloudflare (2). Failover, not rotation: a key is used until it fails | `src/server/ai/router.ts` |
| All providers rate-limited | Signed in: "Finn is very busy right now and the free service has hit its limit for the moment. Try again in a minute. This did not use up one of your questions." Demo: "Finn is busy right now. Try again in a minute; this one did not count." Both already exist and do not charge the message | `MESSAGES.busy`, `FinnDemo.tsx` |

## Provider limits

I cannot read the live free-tier limits of Gemini, Groq, OpenRouter, Mistral or Cloudflare from here, and they change often. **Unverified:** from
memory they are in the range of roughly 10 to 30 requests a minute and a few hundred to a few thousand a day per key, with OpenRouter's free
models much lower unless the account holds credit. Mistral's billing problem (HTTP 402) was reported earlier and is not resolved. Check each
provider's dashboard before launch day and write the real numbers beside this table.

## Rough arithmetic

Assume a worst case where every new user asks Finn the full Free allowance in their first hour (20 messages) and a realistic case where 30% of
them ask 5 questions.

| New users in an hour | Worst case (all use 20) | Realistic (30% ask 5) |
|---|---|---|
| 50 | 1,000 model calls, about 17 a minute | 75 calls, about 1 a minute |
| 500 | 10,000 calls, about 170 a minute | 750 calls, about 12 a minute |

* **50 an hour:** the first thing to break is not Finn. It is the **sign-up email**. Supabase's built-in sender allows only a handful of
  emails an hour, so sign-ups after the first few would never receive their confirmation. Fix it first: `docs/auth-email-resend.md`. Finn copes
  in the realistic case; the worst case is near the free providers' combined per-minute limits, so some users would see the "busy" message.
* **500 an hour:** the sign-up email breaks long before anything else. After that, the realistic case (about 12 calls a minute) is within what
  the pool should serve; the worst case is not (about 170 a minute across free tiers), and most of those users would see the "busy" message and
  retry. Recording and every non-Finn screen are unaffected, because they do not call a model. The Supabase Free plan has no backups and pauses
  after inactivity; upgrade before a launch.
* **The demo:** the whole-site cap of 400 tries a day is 200 visitors at 2 tries each. On launch day it will run out within hours; later visitors
  are told their tries are used and are pointed to sign-up. That protects the Finn allowance for real accounts, which is the intent. If you would
  rather show more people the demo, raise `TRY_SITE_PER_DAY` in `src/server/ai/finn-try.ts`; every extra try spends free-provider quota.

## Before launch day

1. Fix the sign-up sender (`docs/auth-email-resend.md`).
2. Read each AI provider's current free limit and balance; resolve the Mistral 402.
3. Set the Turnstile keys (`.env.example`) if you want the human check on the support form.
4. Decide `TRY_SITE_PER_DAY` and whether to launch with `BILLING_ENABLED=false`.
