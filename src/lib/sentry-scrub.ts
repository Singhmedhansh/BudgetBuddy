/**
 * Removes anything about a person's money or words from an error report BEFORE it leaves the server or the browser.
 *
 * Error monitoring exists to find faults, not to read anyone's records. A report keeps: the kind of error, a cleaned message, the stack
 * (file, function and line only), the route without its query string, the HTTP method, the build and the runtime. It never keeps:
 * request bodies, cookies, headers, query strings, user or IP, breadcrumbs, local variables, custom data, or any amount, description,
 * merchant, email, name or statement text that happened to be inside an error message.
 *
 * This is deliberately blunt: a message loses detail rather than risk carrying a value. Pure functions, so it can be tested without Sentry.
 */

const UUID = /\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi;
const EMAIL = /[^\s@"'<>()]+@[^\s@"'<>()]+\.[a-z]{2,}/gi;
const BEARER = /\b(?:Bearer|Basic)\s+[A-Za-z0-9._~+/=-]{8,}/g;
const TOKENISH = /\b(?:eyJ[A-Za-z0-9_-]{10,}|sk-[A-Za-z0-9_-]{8,}|rzp_(?:live|test)_[A-Za-z0-9]+|AIza[A-Za-z0-9_-]{10,}|gsk_[A-Za-z0-9]+)\b/g;
const CURRENCY = /(?:₹|Rs\.?|INR|USD|\$)\s?\d[\d,]*(?:\.\d+)?/gi;
/** A property or identifier after these words is code, not data, so it is kept: "Cannot read properties of undefined (reading 'map')". */
const KEEP_QUOTED_AFTER = /(?:reading|property|properties of \w+ \(reading|calling|reading from|export|module|function|method)\s*$/i;
const NUMBER = /\d+(?:[.,]\d+)*/g;
/** A number straight after one of these is an error or status code, not an amount. */
const CODE_BEFORE = /(?:status|http|code|errno|pg|sqlstate|error)\s*[:=]?\s*$/i;

const MAX_MESSAGE = 240;

/** Scrubs a message, an exception value or any short text. */
export function scrubText(input: unknown): string {
  if (typeof input !== "string") return "";
  let s = input.slice(0, 2000);
  s = s.replace(BEARER, "[token]").replace(TOKENISH, "[token]").replace(EMAIL, "[email]").replace(UUID, "[id]").replace(CURRENCY, "[amount]");
  // Quoted text is where descriptions, merchants and names end up in validation errors. Keep it only when it is plainly an identifier.
  s = s.replace(/(["'`])((?:\\.|(?!\1).){1,400}?)\1/g, (m, _q: string, inner: string, offset: number, whole: string) => {
    const before = whole.slice(Math.max(0, offset - 40), offset);
    return KEEP_QUOTED_AFTER.test(before) && /^[A-Za-z_$][\w$.]{0,40}$/.test(inner) ? m : "[text]";
  });
  s = s.replace(NUMBER, (m, offset: number, whole: string) => (CODE_BEFORE.test(whole.slice(Math.max(0, offset - 12), offset)) ? m : "[n]"));
  return s.length > MAX_MESSAGE ? `${s.slice(0, MAX_MESSAGE)}…` : s;
}

/** The path of a URL with no query string, no fragment, no host, and ids replaced. */
export function scrubUrl(input: unknown): string | undefined {
  if (typeof input !== "string" || !input) return undefined;
  let path = input;
  try {
    path = new URL(input, "http://x.invalid").pathname;
  } catch {
    path = input.split(/[?#]/)[0];
  }
  return path.replace(UUID, "[id]").replace(/\/\d{3,}(?=\/|$)/g, "/[n]").slice(0, 200);
}

type Json = Record<string, unknown>;
const KEEP_CONTEXTS = new Set(["os", "browser", "runtime", "device", "app"]);

/**
 * The `beforeSend` hook for server and browser. Returns a new, minimal event. Anything not rebuilt here is dropped.
 * Never returns null for an error: the report is kept, only emptied of data.
 */
export function scrubEvent<T extends Json>(event: T): T {
  const e = event as Json;
  const out: Json = {};
  for (const k of ["event_id", "timestamp", "platform", "level", "release", "environment", "sdk", "type", "transaction_info"]) if (e[k] !== undefined) out[k] = e[k];
  if (typeof e.transaction === "string") out.transaction = scrubUrl(e.transaction) ?? e.transaction.slice(0, 120);
  if (typeof e.message === "string") out.message = scrubText(e.message);
  if (e.logentry && typeof (e.logentry as Json).message === "string") out.logentry = { message: scrubText((e.logentry as Json).message) };

  const ex = e.exception as { values?: Json[] } | undefined;
  if (ex?.values) {
    out.exception = {
      values: ex.values.map((v) => {
        const st = v.stacktrace as { frames?: Json[] } | undefined;
        return {
          type: typeof v.type === "string" ? v.type.slice(0, 80) : undefined,
          value: scrubText(v.value),
          mechanism: v.mechanism,
          // File, function and line only: never local variables or the source line, which can hold data.
          ...(st?.frames ? { stacktrace: { frames: st.frames.map((f) => ({ filename: f.filename, function: f.function, lineno: f.lineno, colno: f.colno, in_app: f.in_app, module: f.module })) } } : {}),
        };
      }),
    };
  }

  const req = e.request as Json | undefined;
  if (req) {
    const headers = req.headers as Record<string, string> | undefined;
    out.request = { method: req.method, url: scrubUrl(req.url), ...(headers?.["user-agent"] ? { headers: { "user-agent": String(headers["user-agent"]).slice(0, 200) } } : {}) };
  }

  const ctx = e.contexts as Json | undefined;
  if (ctx) out.contexts = Object.fromEntries(Object.entries(ctx).filter(([k]) => KEEP_CONTEXTS.has(k)));

  // Only the route's own label survives from the tags (for grouping). No user, no ip, no server name, no breadcrumbs, no extra.
  const tags = e.tags as Record<string, unknown> | undefined;
  if (tags) out.tags = Object.fromEntries(Object.entries(tags).filter(([k]) => ["runtime", "route", "handled", "mechanism"].includes(k)).map(([k, v]) => [k, scrubText(String(v)).slice(0, 80)]));
  return out as T;
}

export const SENTRY_COMMON = {
  sendDefaultPii: false,
  tracesSampleRate: 0,
  maxBreadcrumbs: 0,
  attachStacktrace: true,
  beforeBreadcrumb: () => null,
  ignoreErrors: ["NEXT_REDIRECT", "NEXT_NOT_FOUND", "NEXT_HTTP_ERROR_FALLBACK", "AbortError", "ResizeObserver loop"],
} as const;
