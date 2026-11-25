/** The post-migration verification script (supabase/verify/after-migrations.sql) must return nothing on a correct database, and catch each kind of mistake. */
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";

let db: PGlite;
const verify = readFileSync(join(process.cwd(), "supabase/verify/after-migrations.sql"), "utf8");
const problems = async () => (await db.query<{ check: string; detail: string }>(verify)).rows;

beforeAll(async () => {
  db = new PGlite();
  await db.exec(`
    create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
    create schema auth; create table auth.users (id uuid primary key);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    grant usage on schema auth to authenticated, service_role; grant execute on function auth.uid() to authenticated, service_role;
    create schema storage; create table storage.buckets (id text primary key, name text, public boolean default false, file_size_limit bigint, allowed_mime_types text[]);
    create table storage.objects (id uuid default gen_random_uuid() primary key, bucket_id text, name text);
    alter table storage.objects enable row level security;
    grant usage on schema storage to authenticated, anon; grant select, insert, update, delete on storage.objects to authenticated;
    create function storage.foldername(name text) returns text[] language sql immutable as $$ select (string_to_array(name,'/'))[1:array_length(string_to_array(name,'/'),1)-1] $$;
  `);
  const dir = join(process.cwd(), "supabase/migrations");
  for (const f of readdirSync(dir).sort()) await db.exec(readFileSync(join(dir, f), "utf8"));
});

describe("supabase/verify/after-migrations.sql", () => {
  it("returns no rows on a database built from the real migrations", async () => {
    expect(await problems()).toEqual([]);
  });

  it("catches the original allowance bypass if a client grant comes back", async () => {
    await db.exec(`grant execute on function budgetbuddy.ai_settle(bigint, text, text, text, integer, integer, integer, text, integer, integer, integer) to authenticated`);
    expect((await problems()).map((p) => p.check)).toEqual(expect.arrayContaining(["server-only function callable by a client role (authenticated)", "function callable by signed-in people but not in the allow-list"]));
    await db.exec(`revoke execute on function budgetbuddy.ai_settle(bigint, text, text, text, integer, integer, integer, text, integer, integer, integer) from authenticated`);
    expect(await problems()).toEqual([]);
  });

  it("catches a client write grant on the allowance table and a table without row-level security", async () => {
    await db.exec(`grant update on budgetbuddy.ai_usage to authenticated`);
    expect((await problems()).some((p) => p.check === "client role can write ai_usage")).toBe(true);
    await db.exec(`revoke update on budgetbuddy.ai_usage from authenticated`);
    await db.exec(`create table budgetbuddy.oops (id int)`);
    expect((await problems()).some((p) => p.check === "table without row-level security" && p.detail === "oops")).toBe(true);
    await db.exec(`drop table budgetbuddy.oops`);
    expect(await problems()).toEqual([]);
  });

  it("catches a new function that clients can call but nobody approved", async () => {
    await db.exec(`create function budgetbuddy.sneaky() returns int language sql as $$ select 1 $$; grant execute on function budgetbuddy.sneaky() to anon, authenticated;`);
    const p = await problems();
    expect(p.filter((x) => x.detail === "sneaky")).toHaveLength(2);
    await db.exec(`drop function budgetbuddy.sneaky()`);
  });
});
