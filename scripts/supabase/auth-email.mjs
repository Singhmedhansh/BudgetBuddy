#!/usr/bin/env node
/**
 * Supabase Auth: which email sender is in use, and (only with --apply) switch to Resend SMTP and turn on leaked-password protection.
 * Uses the Supabase Management API. Nothing runs unless you set SUPABASE_ACCESS_TOKEN yourself; no secret is ever printed.
 *
 *   SUPABASE_ACCESS_TOKEN=...  node scripts/supabase/auth-email.mjs --check
 *   SUPABASE_ACCESS_TOKEN=... RESEND_API_KEY=... AUTH_FROM_EMAIL=auth@getfintrack.online node scripts/supabase/auth-email.mjs --apply
 *
 * --apply changes PRODUCTION Auth settings. Do the DNS steps in docs/auth-email-resend.md first. Leaked-password protection needs the Pro plan;
 * on Free the API refuses it, and the script reports that without failing the SMTP change.
 */
const REF = process.env.SUPABASE_PROJECT_REF || "glgpgmptugomfxoteyys";
const token = process.env.SUPABASE_ACCESS_TOKEN;
const mode = process.argv.includes("--apply") ? "apply" : process.argv.includes("--check") ? "check" : null;
if (!mode || !token) {
  console.error("Usage: SUPABASE_ACCESS_TOKEN=... node scripts/supabase/auth-email.mjs --check | --apply   (token missing or no mode given)");
  process.exit(2);
}
const url = `https://api.supabase.com/v1/projects/${REF}/config/auth`;
const call = (method, body) => fetch(url, { method, headers: { authorization: `Bearer ${token}`, "content-type": "application/json" }, body: body && JSON.stringify(body) });

const get = await call("GET");
if (!get.ok) { console.error(`Could not read Auth settings (HTTP ${get.status}). Check the token and project ref.`); process.exit(1); }
const cfg = await get.json();
const custom = Boolean(cfg.smtp_host);
console.log(`Email sender: ${custom ? `custom SMTP (${cfg.smtp_host}, from ${cfg.smtp_admin_email ?? "?"})` : "Supabase built-in sender (a few emails an hour, not for production)"}`);
console.log(`Emails per hour limit: ${cfg.rate_limit_email_sent ?? "unknown"}`);
console.log(`Leaked-password protection: ${cfg.password_hibp_enabled ? "on" : "off"}`);
if (mode === "check") process.exit(0);

const key = process.env.RESEND_API_KEY;
const from = process.env.AUTH_FROM_EMAIL;
if (!key || !from) { console.error("--apply needs RESEND_API_KEY and AUTH_FROM_EMAIL (an address on a domain verified in Resend)."); process.exit(2); }
const smtp = { external_email_enabled: true, smtp_host: "smtp.resend.com", smtp_port: "465", smtp_user: "resend", smtp_pass: key, smtp_admin_email: from, smtp_sender_name: "FinTrack", rate_limit_email_sent: 100 };
let r = await call("PATCH", smtp);
console.log(r.ok ? "SMTP: switched to Resend." : `SMTP change refused (HTTP ${r.status}).`);
if (!r.ok) process.exit(1);
r = await call("PATCH", { password_hibp_enabled: true });
console.log(r.ok ? "Leaked-password protection: on." : `Leaked-password protection refused (HTTP ${r.status}); it needs the Pro plan.`);
