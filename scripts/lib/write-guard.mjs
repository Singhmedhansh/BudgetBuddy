// Hard guard for anything that WRITES to a database (end-to-end tests, seed scripts, admin scripts).
//
// A write is refused unless its target is
//   • a database on this machine (localhost, 127.0.0.1, ::1, host.docker.internal, *.localhost), or
//   • a hosted Supabase project whose reference is named in the allow-list: the FINTRACK_WRITE_ALLOWLIST environment
//     variable, comma separated, e.g. "abcdefghijklmnopqrst".
// Nothing else is accepted, and the production project can never be allow-listed: it is refused even if it is named.
//
// The point is that a typo in an env file can never turn a test run into writes against real customers.
// Used by: playwright globalSetup (e2e/global-guard.ts), scripts/billing/*.mjs, and any future seed script.

/** The production Supabase project. Never writable from tests or scripts, whatever the allow-list says. */
export const PRODUCTION_PROJECT_REFS = ["glgpgmptugomfxoteyys"];

const LOCAL_HOSTS = /^(localhost|127\.0\.0\.1|\[::1\]|::1|host\.docker\.internal|[a-z0-9-]+\.localhost)$/i;

/** @param {string | undefined} raw */
export function parseAllowList(raw) {
  return (raw ?? "")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
}

/**
 * What is this URL? Returns `{ kind: "local" | "supabase" | "unknown", ref?: string, host: string }`.
 * @param {string} url
 */
export function classifyTarget(url) {
  let host;
  try {
    host = new URL(url).hostname.toLowerCase();
  } catch {
    return { kind: "unknown", host: "" };
  }
  if (LOCAL_HOSTS.test(host)) return { kind: "local", host };
  const m = host.match(/^([a-z0-9]{20})\.supabase\.(co|in|net)$/);
  if (m) return { kind: "supabase", ref: m[1], host };
  return { kind: "unknown", host };
}

/**
 * Throws unless a write to `url` is allowed. Returns a short description of the target for logging (never a key).
 * @param {string | undefined} url the database (or app) URL a write would go to
 * @param {{ env?: Record<string, string | undefined>, what?: string }} [opts]
 */
export function assertSafeWriteTarget(url, opts = {}) {
  const env = opts.env ?? process.env;
  const what = opts.what ?? "this operation";
  if (!url) throw new Error(`Refusing ${what}: no database URL was given, so the target cannot be checked.`);
  const t = classifyTarget(url);
  if (t.kind === "local") return `local database (${t.host})`;
  if (t.kind === "supabase" && t.ref) {
    if (PRODUCTION_PROJECT_REFS.includes(t.ref)) throw new Error(`Refusing ${what}: ${t.ref} is the PRODUCTION project and can never be written to by tests or scripts.`);
    if (parseAllowList(env.FINTRACK_WRITE_ALLOWLIST).includes(t.ref)) return `allow-listed Supabase project ${t.ref}`;
    throw new Error(`Refusing ${what}: Supabase project ${t.ref} is not in FINTRACK_WRITE_ALLOWLIST. Add its reference there only if it is a non-production project.`);
  }
  throw new Error(`Refusing ${what}: ${t.host || "that URL"} is neither a local database nor a recognised Supabase project.`);
}
