import { describe, expect, it } from "vitest";
import { expireStalePending, STALE_PENDING_MS, type Admin } from "./store";
import { BillingError } from "./types";

/** A recording stand-in for the service-role client: remembers every filter and returns the rows it was told to. */
function fakeAdmin(rows: { id: string; user_id: string | null; provider: string }[], fail = false) {
  const calls: { op: string; args: unknown[] }[] = [];
  const audits: Record<string, unknown>[] = [];
  const chain: Record<string, unknown> = {};
  for (const m of ["update", "eq", "lt"]) chain[m] = (...args: unknown[]) => (calls.push({ op: m, args }), chain);
  chain.select = async () => ({ data: fail ? null : rows, error: fail ? { message: "db" } : null });
  const admin = { from: (table: string) => (table === "billing_audit" ? { insert: async (r: Record<string, unknown>) => (audits.push(r), { error: null }) } : chain) } as unknown as Admin;
  return { admin, calls, audits };
}
const NOW = new Date("2026-12-03T12:00:00Z");

describe("expiring checkouts left pending", () => {
  it("only touches rows that are still pending and older than 24 hours", async () => {
    const { admin, calls } = fakeAdmin([]);
    expect(await expireStalePending(admin, NOW)).toBe(0);
    expect(calls.find((c) => c.op === "eq")?.args).toEqual(["status", "pending"]);
    expect(calls.find((c) => c.op === "lt")?.args).toEqual(["created_at", new Date(NOW.getTime() - STALE_PENDING_MS).toISOString()]);
    expect(STALE_PENDING_MS).toBe(24 * 3_600_000);
    expect(calls.find((c) => c.op === "update")?.args[0]).toMatchObject({ status: "expired" });
  });
  it("counts what it expired and leaves one audit row per expiry, naming no personal data", async () => {
    const { admin, audits } = fakeAdmin([
      { id: "s1", user_id: "u1", provider: "razorpay" },
      { id: "s2", user_id: null, provider: "paypal" },
    ]);
    expect(await expireStalePending(admin, NOW)).toBe(2);
    expect(audits).toHaveLength(2);
    expect(audits[0]).toMatchObject({ user_id: "u1", provider: "razorpay", actor: "sweep", action: "pending_expired", detail: { subscription: "s1" } });
    expect(JSON.stringify(audits)).not.toMatch(/@/);
  });
  it("a database failure is reported, not swallowed", async () => {
    const { admin } = fakeAdmin([], true);
    await expect(expireStalePending(admin, NOW)).rejects.toBeInstanceOf(BillingError);
  });
});
