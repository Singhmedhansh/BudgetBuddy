# Launch: what only the owner can do

Written 3 Dec 2026. Nothing below has been done for you; each item says what is needed.

## Monitoring (Sentry)

Checked by variable name only (values are never read): **`SENTRY_DSN` and `NEXT_PUBLIC_SENTRY_DSN` are not set in Production**, so error monitoring is off
and no test event could be sent. To turn it on: create a Sentry project (Next.js), copy its DSN, and add it to Vercel Production as both
`SENTRY_DSN` (server) and `NEXT_PUBLIC_SENTRY_DSN` (browser), then redeploy. Events are scrubbed by `src/lib/sentry-scrub.ts` before they leave. Then ask
me to send one test event, and create an alert rule for new issues in Sentry.

## Optional: Google sign-in through Supabase (what to create in Google Cloud)

Today the login page shows only the providers switched on in Supabase (`docs/auth-providers.md`). To add Google:

1. Google Cloud console, create or pick a project, APIs & Services, **OAuth consent screen**: app name FinTrack, support email, authorised domain `getfintrack.online`, links to `https://getfintrack.online/legal/privacy` and `/legal/terms`. Scopes: `openid`, `email`, `profile` only. Publish to **Production** (otherwise only test users can sign in).
2. **Credentials, Create credentials, OAuth client ID**, type Web application. Authorised JavaScript origin: `https://getfintrack.online`. Authorised redirect URI: `https://glgpgmptugomfxoteyys.supabase.co/auth/v1/callback`.
3. Copy the client ID and client secret. Paste them into Supabase, Authentication, Sign In / Providers, Google, and enable it. Never paste the secret into chat or git.
4. In Supabase, Authentication, URL Configuration, check the site URL is `https://getfintrack.online` and `https://getfintrack.online/auth/callback` is in the redirect allow-list.
5. Test with a fresh Google account, then run the "How to check it works" list in `docs/auth-providers.md`.

I have not changed any auth setting.
