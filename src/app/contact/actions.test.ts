import { beforeEach, describe, expect, it, vi } from "vitest";

const limits = vi.hoisted(() => ({ allow: true, calls: [] as string[] }));
const rpc = vi.hoisted(() => vi.fn(async () => ({ data: "BB-TEST1234", error: null })));
vi.mock("next/headers", () => ({ headers: async () => new Headers({ "x-real-ip": "203.0.113.9" }) }));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({ auth: { getUser: async () => ({ data: { user: null } }) }, rpc }) }));
vi.mock("@/server/rate-limit", () => ({
  hashKey: (k: string, v: string) => `${k}:${v}`,
  hourWindow: () => "H",
  dayWindow: () => "D",
  withinLimit: async (bucket: string) => (limits.calls.push(bucket), limits.allow),
}));

import { submitSupport } from "./actions";
import { submitHelpFeedback } from "@/app/help/actions";

const form = (extra: Record<string, string> = {}) => {
  const f = new FormData();
  for (const [k, v] of Object.entries({ email: "a@example.com", topic: "billing", subject: "Hello there", message: "A message long enough to pass.", ...extra })) f.set(k, v);
  return f;
};
const okFetch = (success: boolean) => vi.fn(async () => new Response(JSON.stringify({ success }), { status: 200 }));

beforeEach(() => {
  limits.allow = true;
  limits.calls = [];
  rpc.mockClear();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("support form abuse controls", () => {
  it("sends a normal message and counts it per hour and per day against the caller's address", async () => {
    expect(await submitSupport(undefined, form())).toEqual({ done: true, reference: "BB-TEST1234" });
    expect(limits.calls).toEqual(["support_ip_hour", "support_ip_day"]);
  });
  it("refuses, before anything is stored, when the address is over its limit (even with a fresh email each time)", async () => {
    limits.allow = false;
    const r = await submitSupport(undefined, form({ email: "someone-new@example.com" }));
    expect(r.error).toMatch(/several messages/);
    expect(rpc).not.toHaveBeenCalled();
  });
  it("a filled honeypot gets a quiet success and stores nothing", async () => {
    expect(await submitSupport(undefined, form({ website: "x" }))).toEqual({ done: true });
    expect(rpc).not.toHaveBeenCalled();
  });
  it("without Turnstile keys the check is off and the form still works", async () => {
    expect((await submitSupport(undefined, form())).done).toBe(true);
  });
  it("with a Turnstile secret, a missing token is refused", async () => {
    vi.stubEnv("TURNSTILE_SECRET_KEY", "secret");
    vi.stubGlobal("fetch", okFetch(true));
    expect((await submitSupport(undefined, form())).error).toMatch(/confirm you are a person/);
    expect(rpc).not.toHaveBeenCalled();
  });
  it("with a Turnstile secret, a token Cloudflare rejects is refused and one it accepts goes through", async () => {
    vi.stubEnv("TURNSTILE_SECRET_KEY", "secret");
    vi.stubGlobal("fetch", okFetch(false));
    expect((await submitSupport(undefined, form({ "cf-turnstile-response": "tok" }))).error).toBeTruthy();
    vi.stubGlobal("fetch", okFetch(true));
    expect((await submitSupport(undefined, form({ "cf-turnstile-response": "tok" }))).done).toBe(true);
  });
  it("with a Turnstile secret, an unreachable Cloudflare refuses (fail closed)", async () => {
    vi.stubEnv("TURNSTILE_SECRET_KEY", "secret");
    vi.stubGlobal("fetch", vi.fn(async () => { throw new Error("down"); }));
    expect((await submitSupport(undefined, form({ "cf-turnstile-response": "tok" }))).error).toBeTruthy();
  });
});

describe("help feedback abuse controls", () => {
  const fb = () => { const f = new FormData(); f.set("slug", "no-such-article"); f.set("helpful", "yes"); return f; };
  it("an unknown article is rejected before any counter or database call", async () => {
    expect((await submitHelpFeedback(undefined, fb())).error).toBeTruthy();
    expect(limits.calls).toEqual([]);
  });
  const real = () => { const f = new FormData(); f.set("slug", "meet-finn"); f.set("helpful", "yes"); return f; };
  it("counts a vote per hour against the caller's address and stores it", async () => {
    rpc.mockResolvedValueOnce({ data: null, error: null });
    expect(await submitHelpFeedback(undefined, real())).toEqual({ done: true });
    expect(limits.calls).toEqual(["help_feedback_ip_hour"]);
  });
  it("refuses an address over its limit before storing anything", async () => {
    limits.allow = false;
    expect((await submitHelpFeedback(undefined, real())).error).toMatch(/Too much feedback/);
    expect(rpc).not.toHaveBeenCalled();
  });
});
