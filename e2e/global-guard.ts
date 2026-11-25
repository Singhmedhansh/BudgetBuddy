import { readFileSync } from "node:fs";
import { assertSafeWriteTarget } from "../scripts/lib/write-guard.mjs";

/** The Supabase URL the app under test was built with, read from .env.local when the suite starts its own server. */
function localAppUrl(): string | undefined {
  try {
    for (const line of readFileSync(".env.local", "utf8").split(/\r?\n/)) {
      const m = line.match(/^NEXT_PUBLIC_SUPABASE_URL=(.*)$/);
      if (m) return m[1].replace(/^["']|["']$/g, "").trim();
    }
  } catch {
    /* no .env.local */
  }
  return process.env.NEXT_PUBLIC_SUPABASE_URL;
}

/**
 * Playwright globalSetup for every suite that writes. The end-to-end tests create transactions, accounts and users, so they
 * may only run against a local or explicitly allow-listed NON-production database. Two targets are checked:
 *   1. the database the tests talk to directly (E2E_SUPABASE_URL), and
 *   2. the database the app under test uses: .env.local for a local server, or E2E_APP_SUPABASE_URL when the suite is
 *      pointed at a deployment (E2E_BASE_URL / HOSTED_URL), because a deployment's database cannot be read from outside.
 * The production project is refused even if allow-listed (scripts/lib/write-guard.mjs).
 */
export default function globalSetup() {
  if (process.env.E2E_SKIP_WRITE_GUARD === "1") throw new Error("E2E_SKIP_WRITE_GUARD is not supported. Point the suite at a non-production project instead.");
  assertSafeWriteTarget(process.env.E2E_SUPABASE_URL, { what: "the end-to-end test run (E2E_SUPABASE_URL)" });
  const remote = process.env.E2E_BASE_URL || process.env.HOSTED_URL;
  assertSafeWriteTarget(remote ? process.env.E2E_APP_SUPABASE_URL : localAppUrl(), { what: remote ? "the end-to-end run against a deployment (set E2E_APP_SUPABASE_URL to that deployment's database)" : "the end-to-end run against the local app (.env.local NEXT_PUBLIC_SUPABASE_URL)" });
}
