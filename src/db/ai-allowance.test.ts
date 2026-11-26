/**
 * Regression test for audit finding F8/X8/G4: a signed-in Free person could settle their own in-flight Finn call as an "error"
 * (errors are not counted), so the 20-per-5-hours allowance did not hold: the audit script got 100 answers out of 100 tries, and the
 * person also chose the token numbers that the monthly cap adds up. Migration 21 made reserve and settle server-only.
 *
 * This test replays the original attack through every door a signed-in person has (the database API runs functions and queries as
 * the `authenticated` role with their own session) and proves each is closed, and that the real allowance holds. It runs the real
 * migrations in-process.
 */
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";

const ALICE = "00000000-0000-0000-0000-000000000001";
const BOB = "00000000-0000-0000-0000-000000000002";
let db: PGlite;

const denied = (p: Promise<unknown>) => p.then(() => false, () => true);
async function as<T>(role: "authenticated" | "anon" | "service_role", uid: string | null, fn: () => Promise<T>): Promise<T> {
  await db.exec(`set role ${role}; select set_config('request.jwt.claim.sub','${uid ?? ""}',false);`);
  try {
    return await fn();
  } finally {
    await db.exec(`reset role; select set_config('request.jwt.claim.sub','',false);`);
  }
}
const asUser = (uid: string, sql: string) => as("authenticated", uid, () => db.query(sql));
const asServer = (sql: string) => as("service_role", null, () => db.query(sql));

/** What the app passes for the Free plan (src/config/plans.ts): 20 per 5 hours, 40 per day. */
const reserveFor = async (uid: string, perMinute = 1000) => {
  const r = await asServer(`select budgetbuddy.ai_reserve_window_for('${uid}', ${perMinute}, 5, 20, 40, now() - interval '24 hours', 600000, date_trunc('month', now()), 'chat', null) as r`);
  return (r.rows[0] as { r: { allowed: boolean; id?: number; reason?: string } }).r;
};

beforeAll(async () => {
  db = new PGlite();
  await db.exec(`
    create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
    create schema auth; create table auth.users (id uuid primary key);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    grant usage on schema auth to authenticated, service_role; grant execute on function auth.uid() to authenticated, service_role;
    insert into auth.users values ('${ALICE}'), ('${BOB}');
    create schema storage; create table storage.buckets (id text primary key, name text, public boolean default false, file_size_limit bigint, allowed_mime_types text[]);
    create table storage.objects (id uuid default gen_random_uuid() primary key, bucket_id text, name text);
    alter table storage.objects enable row level security;
    grant usage on schema storage to authenticated, anon; grant select, insert, update, delete on storage.objects to authenticated;
    create function storage.foldername(name text) returns text[] language sql immutable as $$ select (string_to_array(name,'/'))[1:array_length(string_to_array(name,'/'),1)-1] $$;
  `);
  const dir = join(process.cwd(), "supabase/migrations");
  for (const f of readdirSync(dir).sort()) await db.exec(readFileSync(join(dir, f), "utf8"));
});

describe("Finn allowance: the self-settle bypass is gone", () => {
  it("exempts only the enrolled user from chat plan quotas and retains the burst guard", async () => {
    const tester = "00000000-0000-0000-0000-000000000003";
    await db.query("insert into auth.users (id) values ($1)", [tester]);
    await db.query("insert into budgetbuddy.finn_chat_quota_exemptions (user_id) values ($1)", [tester]);
    const reserve = (user: string, kind: "chat" | "scan", burst: number) =>
      asServer(`select budgetbuddy.ai_reserve_window_for('${user}', ${burst}, 5, 1, 1, now() - interval '1 day', 1, now(), '${kind}', null) as r`);
    expect((await reserve(tester, "chat", 10)).rows).toMatchObject([{ r: { allowed: true } }]);
    expect((await reserve(tester, "chat", 10)).rows).toMatchObject([{ r: { allowed: true } }]);
    expect((await reserve(tester, "chat", 2)).rows).toMatchObject([{ r: { allowed: false, reason: "minute" } }]);
    expect((await reserve(tester, "scan", 10)).rows).toMatchObject([{ r: { allowed: false, reason: "plan_window" } }]);
    expect(await denied(asUser(BOB, `insert into budgetbuddy.finn_chat_quota_exemptions (user_id) values ('${BOB}')`))).toBe(true);
  });
  it("honest use stops at the advertised 20 in the 5-hour window, and the 21st is refused with a time to retry", async () => {
    let allowed = 0;
    for (let i = 0; i < 25; i++) {
      const r = await reserveFor(ALICE);
      if (!r.allowed) {
        expect(r.reason).toBe("plan_window");
        break;
      }
      allowed++;
      await asServer(`select budgetbuddy.ai_settle_for('${ALICE}', ${r.id}, 'ok', 'groq', 'm', 100, 50, 900)`);
    }
    expect(allowed).toBe(20);
  });

  it("the original attack fails: a person cannot settle their own call, whichever function they try", async () => {
    await db.exec("delete from budgetbuddy.ai_usage");
    const r = await reserveFor(BOB);
    expect(r.allowed).toBe(true);
    const attempts = [
      `select budgetbuddy.ai_settle(${r.id}, 'error', 'gemini', 'm', 0, 0, 900)`, // the call the audit script made (old signature, via defaults)
      `select budgetbuddy.ai_settle(${r.id}, 'error', 'gemini', 'm', 0, 0, 900, null, 0, 0, 0)`,
      `select budgetbuddy.ai_settle_for('${BOB}', ${r.id}, 'error', 'gemini', 'm', 0, 0, 900)`, // the new server-only function, with their own id
    ];
    for (const sql of attempts) expect(await denied(asUser(BOB, sql)), sql).toBe(true);
    // the row is still pending, so it still counts against the allowance
    const row = (await db.query<{ status: string }>(`select status from budgetbuddy.ai_usage where id = ${r.id}`)).rows[0];
    expect(row.status).toBe("pending");
  });

  it("a person cannot reserve for themselves or anyone else, so they cannot choose their own limits", async () => {
    const sqls = [
      `select budgetbuddy.ai_reserve_window(1000, 5, 100000, 100000, now(), 1000000000, now(), 'chat', null)`,
      `select budgetbuddy.ai_reserve_window_for('${BOB}', 1000, 5, 100000, 100000, now(), 1000000000, now(), 'chat', null)`,
      `select budgetbuddy.ai_reserve(1000000, 1000000000)`,
      `select budgetbuddy.ai_reserve_plan(1000000, 1000000, now(), 1000000000, now())`,
    ];
    for (const sql of sqls) {
      expect(await denied(asUser(BOB, sql)), sql).toBe(true);
      expect(await denied(as("anon", null, () => db.query(sql))), `anon: ${sql}`).toBe(true);
    }
  });

  it("a person cannot edit, add or delete usage rows directly", async () => {
    const r = await reserveFor(BOB, 5);
    for (const sql of [
      `update budgetbuddy.ai_usage set status = 'error' where id = ${r.id}`,
      `update budgetbuddy.ai_usage set prompt_tokens = 0, completion_tokens = 0 where user_id = '${BOB}'`,
      `delete from budgetbuddy.ai_usage where user_id = '${BOB}'`,
      `insert into budgetbuddy.ai_usage (user_id, status) values ('${BOB}', 'ok')`,
      `truncate budgetbuddy.ai_usage`,
    ]) expect(await denied(asUser(BOB, sql)), sql).toBe(true);
    // the row is untouched
    expect((await db.query<{ n: number }>(`select count(*)::int n from budgetbuddy.ai_usage where user_id = '${BOB}' and status = 'pending'`)).rows[0].n).toBeGreaterThan(0);
  });

  it("a person can still read their own usage (the meter), and only their own", async () => {
    expect((await asUser(BOB, `select * from budgetbuddy.ai_usage`)).rows.length).toBeGreaterThan(0);
    expect((await asUser(BOB, `select * from budgetbuddy.ai_usage where user_id = '${ALICE}'`)).rows).toHaveLength(0);
  });

  it("with the burst guard alone out of the picture, 100 tries still give only the advertised window", async () => {
    await db.exec("delete from budgetbuddy.ai_usage");
    let ok = 0;
    for (let i = 0; i < 100; i++) {
      const r = await reserveFor(ALICE);
      if (!r.allowed) break;
      ok++;
      // the person has no way to settle as an error; the server settles with what the provider reported
      expect(await denied(asUser(ALICE, `select budgetbuddy.ai_settle(${r.id}, 'error', 'x', 'x', 0, 0, 1)`))).toBe(true);
      await asServer(`select budgetbuddy.ai_settle_for('${ALICE}', ${r.id}, 'ok', 'groq', 'm', 100, 50, 900)`);
    }
    expect(ok).toBe(20);
  });
});

describe("Finn allowance: what the server records is the server's word", () => {
  it("a call the provider failed does not use up the allowance (an honest error is still free)", async () => {
    await db.exec("delete from budgetbuddy.ai_usage");
    for (let i = 0; i < 20; i++) {
      const r = await reserveFor(ALICE);
      await asServer(`select budgetbuddy.ai_settle_for('${ALICE}', ${r.id}, 'error', 'gemini', 'm', 0, 0, 900, 'rate_limit', 3, 1, 1)`);
    }
    expect((await reserveFor(ALICE)).allowed).toBe(true);
  });

  it("settling is for the person named, once, and clamps absurd numbers", async () => {
    await db.exec("delete from budgetbuddy.ai_usage");
    const r = await reserveFor(ALICE);
    await asServer(`select budgetbuddy.ai_settle_for('${BOB}', ${r.id}, 'ok', 'groq', 'm', 5, 5, 5)`); // someone else's id: no effect
    expect((await db.query<{ status: string }>(`select status from budgetbuddy.ai_usage where id = ${r.id}`)).rows[0].status).toBe("pending");
    await asServer(`select budgetbuddy.ai_settle_for('${ALICE}', ${r.id}, 'ok', 'groq', 'm', 2147483647, 2147483647, 2147483647)`);
    const row = (await db.query<{ status: string; prompt_tokens: number; latency_ms: number }>(`select status, prompt_tokens, latency_ms from budgetbuddy.ai_usage where id = ${r.id}`)).rows[0];
    expect(row.status).toBe("ok");
    expect(row.prompt_tokens).toBe(10_000_000);
    expect(row.latency_ms).toBe(3_600_000);
    await asServer(`select budgetbuddy.ai_settle_for('${ALICE}', ${r.id}, 'error', 'groq', 'm', 0, 0, 0)`); // already settled: cannot be flipped
    expect((await db.query<{ status: string }>(`select status from budgetbuddy.ai_usage where id = ${r.id}`)).rows[0].status).toBe("ok");
  });

  it("the monthly token cap holds against server-recorded tokens", async () => {
    await db.exec("delete from budgetbuddy.ai_usage");
    const r = await reserveFor(ALICE);
    await asServer(`select budgetbuddy.ai_settle_for('${ALICE}', ${r.id}, 'ok', 'groq', 'm', 600000, 10, 100)`);
    expect(await reserveFor(ALICE)).toMatchObject({ allowed: false, reason: "plan_month" });
  });

  it("rejects an unknown status, a missing person and a bad kind", async () => {
    const r = await reserveFor(ALICE, 5);
    expect(await denied(asServer(`select budgetbuddy.ai_settle_for('${ALICE}', ${r.id ?? 0}, 'pending', 'x', 'x', 0, 0, 0)`))).toBe(true);
    expect(await denied(asServer(`select budgetbuddy.ai_settle_for(null, 1, 'ok', 'x', 'x', 0, 0, 0)`))).toBe(true);
    expect(await denied(asServer(`select budgetbuddy.ai_reserve_window_for(null, 5, 5, 20, 40, now(), 1000, now(), 'chat', null)`))).toBe(true);
    expect(await denied(asServer(`select budgetbuddy.ai_reserve_window_for('${ALICE}', 5, 5, 20, 40, now(), 1000, now(), 'bogus', null)`))).toBe(true);
  });
});
