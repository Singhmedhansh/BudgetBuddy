import { createHmac } from "node:crypto";
import { createAdminClient } from "@/server/admin";

type Rpc = { rpc: (fn: string, args: Record<string, unknown>) => PromiseLike<{ data: unknown; error: { message: string } | null }> };

function secret(): string | null {
  return process.env.RATE_LIMIT_SECRET?.trim() || process.env.FINN_TRY_SECRET?.trim() || process.env.RECOVERY_COOKIE_SECRET?.trim() || null;
}

/** A one-way key for a counter: an address, a cookie id or a user id never reaches the database in the clear. Null when no secret is set. */
export function hashKey(kind: string, value: string): string | null {
  const key = secret();
  if (!key || !value) return null;
  return createHmac("sha256", key).update(`rl:${kind}:${value}`).digest("hex").slice(0, 40);
}

/**
 * Adds one to a shared counter and says whether the caller is still within `max`. Durable (database) and shared by every server
 * instance (migration 22). FAILS CLOSED: any problem (no service key, no secret, database error, migration not applied) is "not
 * allowed", so a broken limiter can never become an open door.
 */
export async function withinLimit(
  bucket: string,
  keyHash: string | null,
  win: string,
  max: number,
  rpc: Rpc | null = createAdminClient() as unknown as Rpc | null,
): Promise<boolean> {
  if (!rpc || !keyHash) return false;
  try {
    const { data, error } = await rpc.rpc("rate_limit_hit", { p_bucket: bucket, p_key: keyHash, p_win: win, p_max: max });
    if (error || !data) return false;
    return (data as { allowed?: boolean }).allowed === true;
  } catch {
    return false;
  }
}

/** Day and hour labels in UTC for counter windows. */
export const dayWindow = (now = new Date()) => now.toISOString().slice(0, 10);
export const hourWindow = (now = new Date()) => now.toISOString().slice(0, 13);
