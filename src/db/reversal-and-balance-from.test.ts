/** Migration 25: reversals carry the original date, and balance_from keeps older entries out of a balance. */
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";

const ALICE = "00000000-0000-0000-0000-00000000000a";
let db: PGlite;
let space = "";
let food = "";

async function as<T>(fn: () => Promise<T>): Promise<T> {
  await db.exec(`set role authenticated; select set_config('request.jwt.claim.sub','${ALICE}',false);`);
  try {
    return await fn();
  } finally {
    await db.exec(`reset role; select set_config('request.jwt.claim.sub','',false);`);
  }
}
const one = async <T>(sql: string) => (await db.query<T>(sql)).rows[0];
const account = (name: string, balanceFrom: string | null) =>
  as(async () =>
    (await one<{ id: string }>(`insert into budgetbuddy.accounts (space_id,name,type,currency,balance_from) values ('${space}','${name}','savings','INR',${balanceFrom ? `'${balanceFrom}'` : "null"}) returning id`)).id,
  );
const spend = (acct: string, amount: number, at: string) =>
  as(async () =>
    (await one<{ id: string }>(`select budgetbuddy.post_transaction('${space}','expense','${at}','INR',${amount},'${JSON.stringify([{ account_id: acct, amount: -amount }, { category_id: food, amount }])}'::jsonb) id`)).id,
  );
const balance = (acct: string) => as(async () => Number((await one<{ b: string }>(`select coalesce(sum(ledger_balance),0) b from budgetbuddy.account_balances where account_id='${acct}'`)).b));
const reverse = (id: string) => as(async () => (await one<{ id: string }>(`select budgetbuddy.reverse_transaction('${id}') id`)).id);

beforeAll(async () => {
  db = new PGlite();
  await db.exec(`
    create role anon nologin; create role authenticated nologin; create role service_role nologin;
    create schema auth; create table auth.users (id uuid primary key);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    grant usage on schema auth to authenticated; grant execute on function auth.uid() to authenticated;
    insert into auth.users values ('${ALICE}');
    create schema storage; create table storage.buckets (id text primary key, name text, public boolean default false, file_size_limit bigint, allowed_mime_types text[]);
    create table storage.objects (id uuid default gen_random_uuid() primary key, bucket_id text, name text);
    alter table storage.objects enable row level security;
    create function storage.foldername(name text) returns text[] language sql immutable as $$ select (string_to_array(name,'/'))[1:array_length(string_to_array(name,'/'),1)-1] $$;
  `);
  const dir = join(process.cwd(), "supabase/migrations");
  for (const f of readdirSync(dir).sort()) await db.exec(readFileSync(join(dir, f), "utf8"));
  await as(async () => {
    space = (await one<{ id: string }>(`select id from budgetbuddy.create_space('S','personal','INR')`)).id;
    food = (await one<{ id: string }>(`insert into budgetbuddy.categories (space_id,name,kind) values ('${space}','Food','expense') returning id`)).id;
  });
}, 60_000);

describe("reversal date", () => {
  it("is the date of the transaction it cancels", async () => {
    const acct = await account("Old", null);
    const id = await spend(acct, 500, "2026-10-28T06:30:00Z");
    const rev = await reverse(id);
    const row = await one<{ same: boolean }>(`select r.occurred_at = o.occurred_at as same from budgetbuddy.transactions r join budgetbuddy.transactions o on o.id=r.reversal_of where r.id='${rev}'`);
    expect(row.same).toBe(true);
    expect(await balance(acct)).toBe(0);
  });
});

describe("balance_from", () => {
  it("keeps entries dated before it out of the balance, and their reversals too", async () => {
    const acct = await account("New", "2026-11-28T18:30:00Z");
    const old = await spend(acct, 700, "2026-11-10T06:30:00Z");
    await spend(acct, 200, "2026-11-29T06:30:00Z");
    expect(await balance(acct)).toBe(-200);
    await reverse(old);
    expect(await balance(acct)).toBe(-200);
  });
  it("counts every entry when it is not set", async () => {
    const acct = await account("Existing", null);
    await spend(acct, 700, "2020-01-01T00:00:00Z");
    expect(await balance(acct)).toBe(-700);
  });
});
