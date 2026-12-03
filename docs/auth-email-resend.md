# Sign-up emails under load: Resend as the Supabase Auth sender

## What is known

Whether Supabase Auth uses its built-in sender **could not be read** from here: it is an Auth setting, visible only through the Management
API (needs your `SUPABASE_ACCESS_TOKEN`) or the dashboard (Authentication, Emails, SMTP Settings). Run
`SUPABASE_ACCESS_TOKEN=... node scripts/supabase/auth-email.mjs --check` and it prints which sender is active. `docs/launch-environments.md`
lists custom SMTP as a to-do, and the built-in sender allows only a few emails an hour and only to addresses in your team, so
treat it as built-in until the check says otherwise. Read-only advisor check on 3 Dec: leaked-password protection is **off**.

At 50 sign-ups in an hour the built-in sender fails; sign-ups beyond the first few get no confirmation email.

## Steps

1. **Resend, domain:** Resend dashboard, Domains, Add domain `getfintrack.online` (region closest to India is fine). Resend shows DNS records.
2. **DNS** at wherever getfintrack.online's DNS lives: add exactly what Resend shows. It is normally an SPF `TXT` and an MX on a `send.` subdomain, a DKIM `TXT` at `resend._domainkey`, and optionally a DMARC `TXT` at `_dmarc` (`v=DMARC1; p=none; rua=mailto:<your address>`). Click Verify in Resend until all show Verified.
3. **Resend, key:** API Keys, create a key limited to "Sending access" for that domain. Keep it out of chat and git.
4. **Supabase, by hand (alternative to step 5):** Authentication, Emails, SMTP Settings, enable custom SMTP: host `smtp.resend.com`, port `465`, user `resend`, password = the API key, sender `auth@getfintrack.online`, name `FinTrack`. Then raise Authentication, Rate Limits, emails per hour (Free plan allows setting it once custom SMTP is on).
5. **Supabase, by API:** run, with your own values and only when you say go:
   `SUPABASE_ACCESS_TOKEN=... RESEND_API_KEY=... AUTH_FROM_EMAIL=auth@getfintrack.online node scripts/supabase/auth-email.mjs --apply`
   The calls it makes are `GET /v1/projects/glgpgmptugomfxoteyys/config/auth`, then `PATCH` of the same path with `smtp_host`, `smtp_port`, `smtp_user`, `smtp_pass`, `smtp_admin_email`, `smtp_sender_name`, `rate_limit_email_sent`, then `PATCH` with `{"password_hibp_enabled": true}`.
6. **Leaked-password protection** (`password_hibp_enabled`) is a **Pro plan** feature. On the Free plan the API refuses it; the script reports that and keeps the SMTP change.
7. **Test:** sign up with a fresh address you own and check the email arrives within a minute and is not in spam, then run `--check` again.
8. Once custom SMTP is on, the confirmation template in `supabase/templates/confirmation.html` can be pasted into Authentication, Emails, Templates.
