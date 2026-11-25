/** Migration 22: durable, server-only rate-limit counters. Runs the real migrations in-process. */
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";

const ALICE = "00000000-0000-0000-0000-000000000001";
let db: PGlite;
const denied = (p: Promise<unknown>) => p.then(() => false, () => true);
async function as<T>(role: "authenticated" | "anon" | "service_role", fn: () => Promise<T>): Promise<T> {
  await db.exec(`set role ${role}; select set_config('request.jwt.claim.sub','${role === "authenticated" ? ALICE : ""}',false);`);
  try {
    return await fn();
  } finally {
    await db.exec(`reset role; select set_config('request.jwt.claim.sub','',false);`);
  }
}
const hit = async (bucket: string, key: string, win: string, max: number) =>
  (await as("service_role", () => db.query<{ r: { allowed: boolean; n: number } }>(`select budgetbuddy.rate_limit_hit('${bucket}', '${key}', '${win}', ${max}) as r`))).rows[0].r;

beforeAll(async () => {
  db = new PGlite();
  await db.exec(`
    create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
    create schema auth; create table auth.users (id uuid primary key);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    grant usage on schema auth to authenticated, service_role; grant execute on function auth.uid() to authenticated, service_role;
    insert into auth.users values ('${ALICE}');
    create schema storage; create table storage.buckets (id text primary key, name text, public boolean default false, file_size_limit bigint, allowed_mime_types text[]);
    create table storage.objects (id uuid default gen_random_uuid() primary key, bucket_id text, name text);
    alter table storage.objects enable row level security;
    grant usage on schema storage to authenticated, anon; grant select, insert, update, delete on storage.objects to authenticated;
    create function storage.foldername(name text) returns text[] language sql immutable as $$ select (string_to_array(name,'/'))[1:array_length(string_to_array(name,'/'),1)-1] $$;
  `);
  const dir = join(process.cwd(), "supabase/migrations");
  for (const f of readdirSync(dir).sort()) await db.exec(readFileSync(join(dir, f), "utf8"));
});

describe("rate_limit_hit", () => {
  it("counts atomically and flips to not-allowed after the maximum", async () => {
    const out = [];
    for (let i = 0; i < 5; i++) out.push(await hit("try_ip", "abc", "2030-01-01", 3));
    expect(out.map((o) => o.allowed)).toEqual([true, true, true, false, false]);
    expect(out.map((o) => o.n)).toEqual([1, 2, 3, 4, 5]);
  });

  it("keeps buckets, keys and windows apart", async () => {
    expect((await hit("try_ip", "abc", "2030-01-02", 3)).n).toBe(1); // next day
    expect((await hit("try_ip", "def", "2030-01-01", 3)).n).toBe(1); // another key
    expect((await hit("finn_write_hour", "abc", "2030-01-01", 3)).n).toBe(1); // another bucket
  });

  it("gives every call a distinct count", async () => {
    // PGlite is single-connection, so this proves the single-statement upsert, not parallelism.
    const rs = await Promise.all(Array.from({ length: 20 }, () => hit("conc", "k", "w", 10)));
    expect(rs.map((r) => r.n).sort((a, b) => a - b)).toEqual(Array.from({ length: 20 }, (_, i) => i + 1));
    expect(rs.filter((r) => r.allowed)).toHaveLength(10);
  });

  it("rejects a nonsense maximum", async () => {
    expect(await denied(as("service_role", () => db.query(`select budgetbuddy.rate_limit_hit('b','k','w',0)`)))).toBe(true);
  });

  it("forgets counters not touched for 35 days", async () => {
    await hit("old", "k1", "w", 5);
    await db.exec(`update budgetbuddy.rate_limits set updated_at = now() - interval '40 days' where bucket = 'old'`);
    await hit("trigger", "k", "w", 5);
    expect((await db.query(`select 1 from budgetbuddy.rate_limits where bucket = 'old'`)).rows).toHaveLength(0);
  });
});

describe("only the server can touch it", () => {
  it("signed-in people and anonymous visitors can neither call it nor read or write the table", async () => {
    for (const role of ["authenticated", "anon"] as const) {
      expect(await denied(as(role, () => db.query(`select budgetbuddy.rate_limit_hit('b','k','w',5)`))), `${role} call`).toBe(true);
      expect(await denied(as(role, () => db.query(`select * from budgetbuddy.rate_limits`))), `${role} read`).toBe(true);
      expect(await denied(as(role, () => db.query(`insert into budgetbuddy.rate_limits (bucket,key,win,n) values ('b','k','w',1)`))), `${role} insert`).toBe(true);
      expect(await denied(as(role, () => db.query(`update budgetbuddy.rate_limits set n = 0`))), `${role} update`).toBe(true);
      expect(await denied(as(role, () => db.query(`delete from budgetbuddy.rate_limits`))), `${role} delete`).toBe(true);
    }
  });
  it("row-level security is on", async () => {
    const r = await db.query<{ relrowsecurity: boolean }>(`select relrowsecurity from pg_class where oid = 'budgetbuddy.rate_limits'::regclass`);
    expect(r.rows[0].relrowsecurity).toBe(true);
  });
});
