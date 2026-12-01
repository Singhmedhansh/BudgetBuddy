import { beforeEach, describe, expect, it, vi } from "vitest";
import { allowTry, claimTries, demoReply, FINN_TRIES, readTryCookie, writeTryCookie } from "./finn-try";

const TODAY = { year: 2026, month: 11, day: 24 };

describe("Try Finn on the home page", () => {
  beforeEach(() => vi.stubEnv("FINN_TRY_SECRET", "a-long-test-secret-value"));

  it("signs the try count so it cannot be reset by editing the cookie", () => {
    const c = writeTryCookie({ used: 1, claimed: 0 })!;
    expect(readTryCookie(c.value)).toMatchObject({ used: 1, claimed: 0 });
    expect(readTryCookie(c.value).id).toMatch(/^[A-Za-z0-9_-]{8,32}$/);
    expect(c.options.httpOnly).toBe(true);
    // An edited count fails the signature and leaves no free tries.
    const forged = c.value.replace(/^1\./, "0.");
    expect(readTryCookie(forged)).toEqual({ used: FINN_TRIES, claimed: FINN_TRIES, id: "" });
    // so is a swapped id (it is what the per-cookie limit counts)
    expect(readTryCookie(c.value.replace(/\.[A-Za-z0-9_-]+\.([A-Za-z0-9_-]+)$/, ".AAAAAAAAAAAA.$1")).used).toBe(FINN_TRIES);
    expect(readTryCookie(undefined)).toEqual({ used: 0, claimed: 0, id: "" });
  });

  it("answers a spending message in code, without saving anything or calling a model", async () => {
    const r = await demoReply("200 auto, 150 chai yesterday", TODAY);
    expect(r).toMatchObject({ kind: "record", rows: [{ amount: "₹200", day: "Yesterday" }, { amount: "₹150", day: "Yesterday" }] });
  });

  it("keeps its id across messages so tries are counted per cookie", () => {
    const first = writeTryCookie({ used: 0, claimed: 0 })!;
    const id = readTryCookie(first.value).id;
    expect(writeTryCookie({ used: 1, claimed: 0, id })!.value.split(".")[2]).toBe(id);
  });

  it("uses US dollars and Western grouping for US demo visitors", async () => {
    expect(await demoReply("123456 on groceries", TODAY, "US")).toMatchObject({
      kind: "record", rows: [{ amount: "$123,456" }],
    });
  });

  it("adds unclaimed tries to the account once, then marks them claimed", async () => {
    const calls: string[] = [];
    const args: Record<string, unknown>[] = [];
    const rpc = async (fn: string, a: Record<string, unknown>) => {
      calls.push(fn);
      args.push(a);
      return { data: fn === "ai_reserve_window_for" ? { allowed: true, id: calls.length } : null, error: null };
    };
    const cookie = writeTryCookie({ used: 2, claimed: 0 })!.value;
    const next = await claimTries("user-1", cookie, { rpc });
    // The server names whose allowance is used; nothing about it comes from the browser.
    expect(args.every((a) => a.p_user === "user-1")).toBe(true);
    expect(next).toMatchObject({ used: 2, claimed: 2 });
    expect(calls.filter((c) => c === "ai_reserve_window_for")).toHaveLength(2);
    expect(calls.filter((c) => c === "ai_settle_for")).toHaveLength(2);
    // Signing in again on the same browser adds nothing more.
    expect(await claimTries("user-1", writeTryCookie(next!)!.value, { rpc })).toBeNull();
    // With no server-side client at all (no service key) nothing is claimed, and nothing throws.
    expect(await claimTries("user-1", cookie, null)).toBeNull();
  });
});

describe("durable limits for the home-page demo (migration 22)", () => {
  beforeEach(() => vi.stubEnv("FINN_TRY_SECRET", "a-long-test-secret-value"));
  /** An in-memory stand-in for the database function: counts per (bucket, key, window) and answers like rate_limit_hit. */
  const fakeDb = () => {
    const counts = new Map<string, number>();
    const seenKeys: string[] = [];
    const rpc = {
      rpc: async (_fn: string, a: Record<string, unknown>) => {
        const k = `${a.p_bucket}|${a.p_key}|${a.p_win}`;
        seenKeys.push(String(a.p_key));
        const n = (counts.get(k) ?? 0) + 1;
        counts.set(k, n);
        return { data: { allowed: n <= (a.p_max as number), n }, error: null };
      },
    };
    return { rpc, counts, seenKeys };
  };
  const at = new Date("2030-01-01T10:00:00Z");

  it("allows six tries per address per day, in total across cookies, then refuses", async () => {
    const db = fakeDb();
    const r: boolean[] = [];
    for (let i = 0; i < 8; i++) r.push(await allowTry("203.0.113.9", `cookie-number-${i}`, db.rpc, at));
    expect(r).toEqual([true, true, true, true, true, true, false, false]);
    expect(await allowTry("203.0.113.10", "cookie-other-1", db.rpc, at)).toBe(true); // another address is unaffected
    expect(await allowTry("203.0.113.9", "cookie-number-9", db.rpc, new Date("2030-01-02T10:00:00Z"))).toBe(true); // next day
  });

  it("limits one cookie even when the address changes", async () => {
    const db = fakeDb();
    const r: boolean[] = [];
    for (let i = 0; i < 7; i++) r.push(await allowTry(`198.51.100.${i}`, "one-cookie-id-xyz", db.rpc, at));
    expect(r).toEqual([true, true, true, true, true, false, false]); // FINN_TRIES + 3 = 5
  });

  it("has a whole-site daily ceiling", async () => {
    const db = fakeDb();
    let refused = -1;
    for (let i = 0; i < 405; i++) if (!(await allowTry(`10.${i % 250}.${Math.floor(i / 250)}.1`, `site-cookie-${i}`, db.rpc, at))) { refused = i; break; }
    expect(refused).toBe(400);
  });

  it("stores only one-way hashes: never an address or a cookie id", async () => {
    const db = fakeDb();
    await allowTry("203.0.113.77", "my-cookie-id-abcdef", db.rpc, at);
    for (const k of db.seenKeys) {
      expect(k).toMatch(/^[0-9a-f]{40}$/);
      expect(k).not.toContain("203");
    }
  });

  it("FAILS CLOSED: a database error, a missing client, a missing secret or an unreadable answer all refuse", async () => {
    const boom = { rpc: async () => ({ data: null, error: { message: "function does not exist" } }) };
    const thrown = { rpc: async () => { throw new Error("network"); } };
    const odd = { rpc: async () => ({ data: { allowed: "yes" }, error: null }) };
    for (const rpc of [boom, thrown, odd, null]) expect(await allowTry("203.0.113.9", "some-cookie-id", rpc, at)).toBe(false);
    vi.stubEnv("FINN_TRY_SECRET", "");
    vi.stubEnv("RECOVERY_COOKIE_SECRET", "");
    vi.stubEnv("RATE_LIMIT_SECRET", "");
    expect(await allowTry("203.0.113.9", "some-cookie-id", fakeDb().rpc, at)).toBe(false);
  });

  it("refuses when the visitor has no cookie id to count", async () => {
    expect(await allowTry("203.0.113.9", "", fakeDb().rpc, at)).toBe(false);
  });
});
