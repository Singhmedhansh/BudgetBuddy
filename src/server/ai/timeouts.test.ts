import { afterEach, describe, expect, it, vi } from "vitest";
import { ask, isHeavyRequest, type UsageStore } from "./assistant";
import { readAiConfig } from "./config";
import type { Facts } from "./grounding";
import { groq } from "./providers";
import type { RouterResult } from "./router";
import type { CompletionRequest } from "./types";

afterEach(() => vi.unstubAllGlobals());

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const sse = (obj: unknown) => new TextEncoder().encode(`data: ${JSON.stringify(obj)}\n\n`);
const chunk = (t: string) => sse({ choices: [{ delta: { content: t } }] });

/** A streaming response whose chunks arrive at the given times (ms after the request), then ends. */
function streamAt(schedule: { at: number; bytes: Uint8Array }[], signal?: AbortSignal | null) {
  return new Response(
    new ReadableStream({
      async start(c) {
        // like a real fetch body: aborting the request errors a read that is waiting
        let dead = false;
        signal?.addEventListener("abort", () => {
          dead = true;
          try {
            c.error(Object.assign(new Error("aborted"), { name: "AbortError" }));
          } catch {
            /* already closed */
          }
        });
        const t0 = Date.now();
        for (const { at, bytes } of schedule) {
          const wait = at - (Date.now() - t0);
          if (wait > 0) await sleep(wait);
          if (dead || signal?.aborted) return;
          c.enqueue(bytes);
        }
        if (!dead) c.close();
      },
    }),
    { status: 200 },
  );
}
const stubFetch = (schedule: { at: number; bytes: Uint8Array }[]) =>
  vi.stubGlobal(
    "fetch",
    vi.fn(
      (_u: string, init: RequestInit) =>
        new Promise<Response>((resolve, reject) => {
          const onAbort = () => reject(Object.assign(new Error("aborted"), { name: "AbortError" }));
          init.signal?.addEventListener("abort", onAbort);
          // headers arrive at once; the body follows the schedule, and aborts when the signal fires
          const r = streamAt(schedule, init.signal);
          resolve(r);
          init.signal?.addEventListener("abort", () => undefined);
        }),
    ),
  );

const req = (over: Partial<CompletionRequest> = {}): CompletionRequest => ({
  system: "S",
  messages: [{ role: "user", content: "hi" }],
  maxOutputTokens: 100,
  ...over,
});

describe("AI_TIMEOUT_MS on a stream limits silence, not length", () => {
  it("the first token must arrive within the timeout", async () => {
    stubFetch([{ at: 400, bytes: chunk("late") }]);
    const t0 = Date.now();
    await expect(groq.stream!("k", "m", req({ timeoutMs: 80 }), () => undefined)).rejects.toMatchObject({ kind: "timeout" });
    expect(Date.now() - t0).toBeLessThan(300);
  });

  it("a long answer that keeps flowing is not cut off, even when its total time passes the timeout", async () => {
    // a chunk every 40 ms for 400 ms in total, against an 80 ms limit
    const schedule = Array.from({ length: 10 }, (_, i) => ({ at: 20 + i * 40, bytes: chunk(`w${i} `) }));
    stubFetch(schedule);
    const got: string[] = [];
    const r = await groq.stream!("k", "m", req({ timeoutMs: 80 }), (t) => got.push(t));
    expect(got.length).toBe(10);
    expect(r.text).toContain("w9");
  });

  it("a stall between chunks longer than the timeout ends it", async () => {
    stubFetch([
      { at: 10, bytes: chunk("a ") },
      { at: 20, bytes: chunk("b ") },
      { at: 500, bytes: chunk("c ") },
    ]);
    await expect(groq.stream!("k", "m", req({ timeoutMs: 80 }), () => undefined)).rejects.toMatchObject({ kind: "timeout" });
  });

  it("the overall deadline still ends a stream that never stalls", async () => {
    const schedule = Array.from({ length: 40 }, (_, i) => ({ at: 10 + i * 20, bytes: chunk("x ") }));
    stubFetch(schedule);
    const ctl = new AbortController();
    setTimeout(() => ctl.abort("deadline"), 100);
    await expect(
      groq.stream!("k", "m", req({ timeoutMs: 80, signal: ctl.signal }), () => undefined),
    ).rejects.toMatchObject({ kind: "timeout" });
  });

  it("an error response whose body never arrives is cut off too (the timer stays armed while it is read)", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(
        (_u: string, init: RequestInit) =>
          Promise.resolve({
            ok: false,
            status: 500,
            body: {},
            headers: new Headers(),
            text: () =>
              new Promise<string>((_, reject) =>
                init.signal?.addEventListener("abort", () => reject(new Error("aborted"))),
              ),
          } as unknown as Response),
      ),
    );
    const t0 = Date.now();
    await expect(groq.stream!("k", "m", req({ timeoutMs: 60 }), () => undefined)).rejects.toMatchObject({ kind: "server" });
    expect(Date.now() - t0).toBeLessThan(400);
  });
});

describe("config: the limits and the function ceiling", () => {
  it("plain chat 7 s / 15 s; attachment or long plan 20 s / 35 s; both under the 60 s route limit", () => {
    const l = readAiConfig({}).limits;
    expect([l.timeoutMs, l.deadlineMs, l.heavyTimeoutMs, l.heavyDeadlineMs]).toEqual([7_000, 15_000, 20_000, 35_000]);
    expect(l.heavyDeadlineMs!).toBeLessThan(60_000);
  });
  it("a value that would cross the function limit is refused, and the default is used", () => {
    expect(readAiConfig({ AI_HEAVY_DEADLINE_MS: "70000" }).limits.heavyDeadlineMs).toBe(35_000);
    expect(readAiConfig({ AI_HEAVY_DEADLINE_MS: "50000" }).limits.heavyDeadlineMs).toBe(50_000);
  });
  it("what is a heavy request", () => {
    expect(isHeavyRequest("what did I spend", true)).toBe(true);
    expect(isHeavyRequest("make me a month-by-month savings plan for 1 lakh", false)).toBe(true);
    expect(isHeavyRequest("walk me through the old and new tax regime", false)).toBe(true);
    expect(isHeavyRequest("how much did I spend on food this month", false)).toBe(false);
    expect(isHeavyRequest("what is a SIP", false)).toBe(false);
  });
});

const FACTS = {
  asOf: "2026-11-25",
  space: { name: "Home", currency: "INR", sample: false },
  netWorth: "1080.00",
  held: "1200.00",
  owed: "0.00",
  accounts: [],
  thisMonth: { label: "November 2026", income: "1000.00", spending: "120.00", net: "880.00", keptPercent: 88 },
  topCategories: [],
  budgets: [],
} as Facts;
const result = (text: string): RouterResult => ({ text, promptTokens: 1, completionTokens: 1, provider: "groq", model: "m", attempts: 1, fallbacks: 0, rateLimited: 0 });

/** Real limits are 7/15/20/35 s. These runs use the same shape at a thousandth of the size. */
const base = readAiConfig({ AI_ENABLED: "true", GROQ_API_KEYS: "k" });
const tiny = {
  ...base,
  limits: { ...base.limits, timeoutMs: 7, deadlineMs: 60, heavyTimeoutMs: 20, heavyDeadlineMs: 400 },
};

function run(q: string, over: Record<string, unknown>, delay: number) {
  const settled: string[] = [];
  const usage: UsageStore = { reserve: async () => ({ allowed: true as const, id: 1 }), settle: async (_i, r) => void settled.push(r.status) };
  const seen: CompletionRequest[] = [];
  const generate = vi.fn(async (_c: unknown, r: CompletionRequest) => {
    seen.push(r);
    await sleep(delay);
    return result("[A] You spent ₹120.00 this month.");
  });
  const done = ask(q, { config: tiny, usage, loadFacts: async () => FACTS, generate: generate as never, ...over });
  return { done, seen, settled };
}

describe("ask: plain chat and heavy requests get different budgets", () => {
  it("plain chat: 7 s per provider (scaled), and a slow answer is cut at the 15 s deadline (scaled) and not counted", async () => {
    const x = run("how much did I spend this month", {}, 200);
    const r = await x.done;
    expect(x.seen[0].timeoutMs).toBe(7);
    expect(r).toMatchObject({ ok: false, reason: "timeout" });
    expect(x.settled).toEqual(["error"]);
  });

  it("an attached statement: 20 s per provider (scaled) and the same slow answer now completes inside the 35 s deadline (scaled)", async () => {
    const x = run("what did I spend this month", { document: { name: "statement.pdf", text: "Date, Amount" } }, 200);
    const r = await x.done;
    expect(x.seen[0].timeoutMs).toBe(20);
    expect(r).toMatchObject({ ok: true });
    expect(x.settled).toEqual(["ok"]);
  });

  it("a long-plan question gets the heavy budget too", async () => {
    const x = run("make me a month-by-month plan to save 1 lakh", {}, 200);
    const r = await x.done;
    expect(x.seen[0].timeoutMs).toBe(20);
    expect(r.ok).toBe(true);
  });

  it("the heavy deadline is still a deadline", async () => {
    const x = run("what did I spend this month", { document: { name: "s.pdf", text: "x" } }, 2_000);
    const t0 = Date.now();
    const r = await x.done;
    expect(Date.now() - t0).toBeLessThan(1_500);
    expect(r).toMatchObject({ ok: false, reason: "timeout" });
    expect(x.settled).toEqual(["error"]);
  });
});
