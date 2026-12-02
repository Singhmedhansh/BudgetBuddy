#!/usr/bin/env node
/**
 * Read-only check that the database accepts the queries the app builds, especially the ones that embed other tables.
 * Mocked tests cannot catch these: a rejected embed makes a page come back empty with no error shown.
 *
 *   QA_EMAIL=... QA_PASSWORD=... node scripts/query-contract.mjs
 *
 * Run it against the project you are about to release to, with a test account that already has some data. It only reads
 * (GET requests, limit 1) so it is safe against any database. It never prints the password or a token.
 * Exit code 1 means at least one query was rejected.
 */
import { readFileSync } from "node:fs";

function env(name) {
  if (process.env[name]) return process.env[name];
  try {
    const m = readFileSync(".env.local", "utf8").match(new RegExp(`^${name}="?([^"\\r\\n]+)`, "m"));
    return m ? m[1] : undefined;
  } catch {
    return undefined;
  }
}

const url = env("NEXT_PUBLIC_SUPABASE_URL");
const key = env("NEXT_PUBLIC_SUPABASE_ANON_KEY") || env("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY");
const email = process.env.QA_EMAIL;
const password = process.env.QA_PASSWORD;
if (!url || !key || !email || !password) {
  console.error("Set QA_EMAIL and QA_PASSWORD (and have NEXT_PUBLIC_SUPABASE_URL and a public key in .env.local).");
  process.exit(2);
}

const auth = await fetch(`${url}/auth/v1/token?grant_type=password`, {
  method: "POST",
  headers: { apikey: key, "content-type": "application/json" },
  body: JSON.stringify({ email, password }),
});
if (!auth.ok) {
  console.error("Could not sign in with those credentials.");
  process.exit(2);
}
const { access_token: token, user } = await auth.json();
const headers = { apikey: key, authorization: `Bearer ${token}`, "accept-profile": "budgetbuddy" };

// Keep this list in step with the embedded selects in src/. Each is the same select string the app sends.
const QUERIES = [
  ["session: memberships with their spaces", `financial_space_members?select=role,financial_spaces(*)&user_id=eq.${user.id}`],
  ["transactions with entries", "transactions?select=*,ledger_entries(account_id,category_id,amount)"],
  ["transactions list with the original of a reversal", "transactions?select=*,ledger_entries(account_id,category_id,amount),original:reversal_of(merchant,description)"],
  ["transactions with merchant history", "transactions?select=merchant,occurred_at,amount,ledger_entries(account_id,category_id,amount)"],
  ["transactions for analytics", "transactions?select=id,merchant,description,notes,type,status,amount,currency,occurred_at,reversal_of,refund_of,ledger_entries(account_id,category_id,amount)"],
  ["entries inside a period", "ledger_entries?select=amount,transactions!inner(occurred_at)"],
  ["entries by category", "ledger_entries?select=category_id,amount,transactions!inner(occurred_at,status)"],
  ["import rules with category names", "import_category_rules?select=narration,kind,categories(name)"],
  ["profile", "profiles?select=*"],
  ["accounts", "accounts?select=*"],
  ["categories", "categories?select=*"],
  ["recurring items", "recurring_items?select=*"],
  ["entitlement", "entitlements?select=plan,status,current_period_end"],
  ["own billing", "billing_subscriptions?select=status,interval,provider,current_period_end,amount_minor,currency"],
];

let failed = 0;
for (const [label, path] of QUERIES) {
  const res = await fetch(`${url}/rest/v1/${path}${path.includes("?") ? "&" : "?"}limit=1`, { headers });
  if (res.ok) {
    console.log(`ok    ${label}`);
  } else {
    failed++;
    const body = await res.json().catch(() => ({}));
    console.log(`FAIL  ${label}: ${res.status} ${body.message ?? ""}`);
  }
}
console.log(failed ? `\n${failed} of ${QUERIES.length} queries were rejected.` : `\nAll ${QUERIES.length} queries were accepted.`);
process.exit(failed ? 1 : 0);
