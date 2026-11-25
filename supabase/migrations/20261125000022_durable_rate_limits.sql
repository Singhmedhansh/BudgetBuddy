-- Migration 22: rate limits that survive restarts and are shared by every server instance.
--
-- Until now the limits on the home-page "Try Finn" (per network address per day, and a site-wide daily ceiling) lived in each server
-- instance's memory: a restart or a second instance reset them, so they were not limits. Finn's auto-saved records had no write limit.
--
--   rate_limits       one counter per (bucket, key, window). Keys are one-way hashes made by the server (never an address, an email
--                     or a user id in the clear). Nobody but the server can read or write it.
--   rate_limit_hit    atomically adds one and says whether the caller is still within the maximum. Server only (service role).
--
-- The application treats any error here as "not allowed" (fail closed). Counters not touched for 35 days are removed as a side effect.
-- Rollback: supabase/rollback/20261125000022_durable_rate_limits_down.sql

create table budgetbuddy.rate_limits (
  bucket text not null check (char_length(bucket) between 1 and 40),
  key text not null check (char_length(key) between 1 and 128),
  win text not null check (char_length(win) between 1 and 40),
  n integer not null default 0 check (n >= 0),
  updated_at timestamptz not null default now(),
  primary key (bucket, key, win)
);
alter table budgetbuddy.rate_limits enable row level security;
-- No policy on purpose: row-level security denies everyone who is subject to it. The service role is not.
revoke all on budgetbuddy.rate_limits from public, anon, authenticated;
grant select, insert, update, delete on budgetbuddy.rate_limits to service_role;
create index rate_limits_updated on budgetbuddy.rate_limits (updated_at);

create function budgetbuddy.rate_limit_hit(p_bucket text, p_key text, p_win text, p_max integer) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare cnt integer;
begin
  if p_max is null or p_max < 1 then raise exception 'Bad limit' using errcode = '22023'; end if;
  insert into budgetbuddy.rate_limits as r (bucket, key, win, n) values (p_bucket, p_key, p_win, 1)
    on conflict (bucket, key, win) do update set n = r.n + 1, updated_at = now()
    returning r.n into cnt;
  delete from budgetbuddy.rate_limits where ctid in (select ctid from budgetbuddy.rate_limits where updated_at < now() - interval '35 days' limit 50);
  return jsonb_build_object('allowed', cnt <= p_max, 'n', cnt);
end $$;
revoke all on function budgetbuddy.rate_limit_hit(text, text, text, integer) from public, anon, authenticated;
grant execute on function budgetbuddy.rate_limit_hit(text, text, text, integer) to service_role;
