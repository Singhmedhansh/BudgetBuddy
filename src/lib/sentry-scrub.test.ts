import { describe, expect, it } from "vitest";
import { SENTRY_COMMON, scrubEvent, scrubText, scrubUrl } from "./sentry-scrub";

const SECRETS = ["Swiggy order 4821", "₹1,23,456.78", "priya.sharma@example.com", "400 on food", "HDFC0001234", "chai at Blue Tokai", "Bearer abcdef0123456789abcdef", "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9", "9f1c2a3e-1111-4222-8333-444455556666"];

describe("error reports carry no money, words or identities", () => {
  it("removes amounts, emails, ids, tokens and quoted text from a message", () => {
    const msg = `Invalid input: expected number, received "400 on food" for merchant 'Blue Tokai' amount ₹1,23,456.78 user priya.sharma@example.com id 9f1c2a3e-1111-4222-8333-444455556666 Authorization: Bearer abcdef0123456789abcdef eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9`;
    const out = scrubText(msg);
    for (const s of SECRETS) expect(out, s).not.toContain(s);
    expect(out).not.toMatch(/\d{2,}/);
    expect(out).toContain("Invalid input");
  });

  it("keeps what a developer needs: the kind of error, identifiers it names and HTTP or database codes", () => {
    expect(scrubText("Cannot read properties of undefined (reading 'map')")).toBe("Cannot read properties of undefined (reading 'map')");
    expect(scrubText("Request failed with status 502")).toBe("Request failed with status 502");
    expect(scrubText("pg error: 23505 duplicate key")).toContain("23505");
  });

  it("truncates a long message and ignores non-strings", () => {
    expect(scrubText("x".repeat(5000)).length).toBeLessThanOrEqual(241);
    for (const v of [null, undefined, 5, {}, []]) expect(scrubText(v)).toBe("");
  });

  it("reduces a URL to its path, with no query, host or ids", () => {
    expect(scrubUrl("https://getfintrack.online/app/transactions?q=Swiggy&min=500#x")).toBe("/app/transactions");
    expect(scrubUrl("/app/import/9f1c2a3e-1111-4222-8333-444455556666/errors?x=1")).toBe("/app/import/[id]/errors");
    expect(scrubUrl("/app/accounts/123456")).toBe("/app/accounts/[n]");
    expect(scrubUrl("")).toBeUndefined();
  });
});

describe("scrubEvent", () => {
  const dirty = {
    event_id: "e1",
    timestamp: 1,
    platform: "node",
    level: "error",
    release: "abc1234",
    environment: "production",
    message: "failed for priya.sharma@example.com spending ₹4,500",
    user: { id: "u1", email: "priya.sharma@example.com", ip_address: "203.0.113.4" },
    server_name: "host-1",
    request: { method: "POST", url: "https://getfintrack.online/api/finn/ask?q=chai", data: { question: "400 on food at Swiggy" }, cookies: { session: "secret" }, query_string: "q=chai", headers: { cookie: "secret", authorization: "Bearer x", "user-agent": "Mozilla/5.0" } },
    extra: { transaction: { description: "Swiggy", amount: 400 } },
    breadcrumbs: [{ message: "fetch /rest/v1/transactions?description=eq.Swiggy" }],
    tags: { runtime: "node", route: "/api/finn/ask", customer: "priya" },
    contexts: { runtime: { name: "node" }, os: { name: "Windows" }, custom: { balance: 12345 }, trace: { trace_id: "t" } },
    exception: {
      values: [
        {
          type: "ZodError",
          value: 'Invalid "Swiggy order 4821" at amount 4821.50',
          stacktrace: { frames: [{ filename: "/var/task/app/api/finn/ask/route.js", function: "POST", lineno: 10, colno: 3, in_app: true, vars: { question: "400 on food" }, pre_context: ["const amount = 4821.5"], context_line: "x", post_context: [] }] },
        },
      ],
    },
  };
  const out = scrubEvent(dirty) as Record<string, unknown>;
  const text = JSON.stringify(out);

  it("contains none of the sensitive values anywhere in the serialised event", () => {
    for (const s of ["priya", "203.0.113.4", "Swiggy", "4821", "4,500", "400 on food", "secret", "Bearer", "chai", "12345", "host-1", "q=chai"]) expect(text, s).not.toContain(s);
  });

  it("drops user, extra, breadcrumbs, server name, cookies, body, query and local variables", () => {
    for (const k of ["user", "extra", "breadcrumbs", "server_name"]) expect(out).not.toHaveProperty(k);
    const req = out.request as Record<string, unknown>;
    expect(Object.keys(req).sort()).toEqual(["headers", "method", "url"]);
    expect(req.url).toBe("/api/finn/ask");
    expect(req.headers).toEqual({ "user-agent": "Mozilla/5.0" });
    const frame = ((out.exception as { values: { stacktrace: { frames: Record<string, unknown>[] } }[] }).values[0].stacktrace.frames)[0];
    expect(Object.keys(frame)).not.toEqual(expect.arrayContaining(["vars", "pre_context", "context_line"]));
    expect(frame).toMatchObject({ filename: "/var/task/app/api/finn/ask/route.js", function: "POST", lineno: 10 });
  });

  it("keeps what is needed to find the fault", () => {
    expect(out).toMatchObject({ event_id: "e1", level: "error", release: "abc1234", environment: "production", platform: "node" });
    expect((out.exception as { values: { type: string }[] }).values[0].type).toBe("ZodError");
    expect(out.tags).toEqual({ runtime: "node", route: "/api/finn/ask" });
    expect(Object.keys(out.contexts as object).sort()).toEqual(["os", "runtime"]);
  });

  it("never throws on a strange event and never returns null", () => {
    for (const ev of [{}, { exception: {} }, { exception: { values: [{}] } }, { request: {} }, { message: 5 }]) expect(() => scrubEvent(ev as never)).not.toThrow();
    expect(scrubEvent({} as never)).toEqual({});
  });
});

describe("SDK settings", () => {
  it("send no default PII, trace nothing, keep no breadcrumbs", () => {
    expect(SENTRY_COMMON.sendDefaultPii).toBe(false);
    expect(SENTRY_COMMON.tracesSampleRate).toBe(0);
    expect(SENTRY_COMMON.maxBreadcrumbs).toBe(0);
    expect(SENTRY_COMMON.beforeBreadcrumb()).toBeNull();
  });
});
