-- Migration 21: Finn's allowance can only be reserved and settled by the server.
--
-- The problem (audit finding F8/X8/G4). ai_reserve*, and ai_settle were granted to `authenticated`, so any signed-in person
-- could call them over the database API with their own session. Settling their own in-flight call with status 'error'
-- removes it from every allowance count (the counts ignore errors), and the caller also chose the token numbers that the
-- monthly token cap adds up. A Free person could therefore ask Finn an unlimited number of questions; only the
-- five-per-minute burst guard remained.
--
-- The fix.
--   * New functions ai_reserve_window_for / ai_settle_for take the person's id as an argument and are executable by the
--     server's service role ONLY. The server (never the browser) decides who is being counted, and the token counts and
--     status it settles with come from the model provider's response in server code.
--   * Every older reserve/settle function is revoked from `authenticated`, `anon` and `public`.
--   * ai_usage stays readable by its owner (select only) and has no insert/update/delete grant for anyone but the server.
-- ai_quota and ai_quota_window (read-only, "how many have I used") are unchanged.
--
-- Rollback: supabase/rollback/20261125000021_ai_allowance_server_only_down.sql

create function budgetbuddy.ai_reserve_window_for(
  p_user uuid,
  p_per_minute integer,
  p_window_hours integer,
  p_window_max integer,
  p_day_max integer,
  p_day_start timestamptz,
  p_tokens_per_month integer,
  p_month_start timestamptz,
  p_kind text default 'chat',
  p_kind_day_max integer default null
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := p_user;
  win_start timestamptz := now() - make_interval(hours => p_window_hours);
  n integer;
  oldest timestamptz;
  toks bigint;
  new_id bigint;
begin
  if me is null then raise exception 'A person is required' using errcode = '22023'; end if;
  if p_kind not in ('chat', 'scan', 'doc') then raise exception 'Unknown kind' using errcode = '22023'; end if;
  if p_window_hours < 1 or p_window_hours > 24 or p_window_max < 1 or p_day_max < 1 or p_per_minute < 1 then
    raise exception 'Bad limits' using errcode = '22023';
  end if;
  perform pg_advisory_xact_lock(hashtext('bb-ai:' || me::text));

  -- Burst guard: every try counts here, failed or not, so a loop cannot hammer the providers.
  select count(*) into n from budgetbuddy.ai_usage where user_id = me and created_at > now() - interval '1 minute';
  if n >= p_per_minute then
    return jsonb_build_object('allowed', false, 'reason', 'minute', 'retry_at', now() + interval '1 minute');
  end if;

  -- Rolling window: the next use frees up when the oldest counted use in the window is older than the window.
  select count(*) into n from budgetbuddy.ai_usage
    where user_id = me and created_at > win_start and status <> 'error';
  if n >= p_window_max then
    select created_at into oldest from budgetbuddy.ai_usage
      where user_id = me and created_at > win_start and status <> 'error'
      order by created_at asc offset (n - p_window_max) limit 1;
    return jsonb_build_object('allowed', false, 'reason', 'plan_window',
      'retry_at', oldest + make_interval(hours => p_window_hours));
  end if;

  select count(*) into n from budgetbuddy.ai_usage
    where user_id = me and created_at >= p_day_start and status <> 'error';
  if n >= p_day_max then
    return jsonb_build_object('allowed', false, 'reason', 'plan_day', 'retry_at', p_day_start + interval '1 day');
  end if;

  if p_kind_day_max is not null then
    select count(*) into n from budgetbuddy.ai_usage
      where user_id = me and created_at >= p_day_start and status <> 'error' and kind = p_kind;
    if n >= p_kind_day_max then
      return jsonb_build_object('allowed', false, 'reason', 'kind_day', 'retry_at', p_day_start + interval '1 day');
    end if;
  end if;

  select coalesce(sum(prompt_tokens + completion_tokens), 0) into toks from budgetbuddy.ai_usage
    where user_id = me and created_at >= p_month_start;
  if toks >= p_tokens_per_month then
    return jsonb_build_object('allowed', false, 'reason', 'plan_month');
  end if;

  insert into budgetbuddy.ai_usage (user_id, kind) values (me, p_kind) returning id into new_id;
  return jsonb_build_object('allowed', true, 'id', new_id);
end $$;

create function budgetbuddy.ai_settle_for(
  p_user uuid, p_id bigint, p_status text, p_provider text, p_model text, p_prompt integer, p_completion integer, p_latency integer,
  p_error_kind text default null, p_attempts integer default 0, p_fallbacks integer default 0, p_rate_limited integer default 0
) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if p_user is null then raise exception 'A person is required' using errcode = '22023'; end if;
  if p_status not in ('ok', 'error') then raise exception 'Invalid status' using errcode = '22023'; end if;
  update budgetbuddy.ai_usage
     set status = p_status, provider = left(p_provider, 40), model = left(p_model, 80),
         prompt_tokens = least(greatest(0, p_prompt), 10000000), completion_tokens = least(greatest(0, p_completion), 10000000),
         latency_ms = least(greatest(0, p_latency), 3600000),
         error_kind = left(p_error_kind, 40),
         attempts = least(greatest(0, p_attempts), 100), fallbacks = least(greatest(0, p_fallbacks), 100),
         rate_limited = least(greatest(0, p_rate_limited), 100)
   where id = p_id and user_id = p_user and status = 'pending';
end $$;

-- Server only.
revoke all on function budgetbuddy.ai_reserve_window_for(uuid, integer, integer, integer, integer, timestamptz, integer, timestamptz, text, integer) from public, anon, authenticated;
revoke all on function budgetbuddy.ai_settle_for(uuid, bigint, text, text, text, integer, integer, integer, text, integer, integer, integer) from public, anon, authenticated;
grant execute on function budgetbuddy.ai_reserve_window_for(uuid, integer, integer, integer, integer, timestamptz, integer, timestamptz, text, integer) to service_role;
grant execute on function budgetbuddy.ai_settle_for(uuid, bigint, text, text, text, integer, integer, integer, text, integer, integer, integer) to service_role;
grant usage on schema budgetbuddy to service_role;

-- The client-callable versions: closed.
revoke execute on function budgetbuddy.ai_reserve(integer, integer) from public, anon, authenticated;
revoke execute on function budgetbuddy.ai_reserve_plan(integer, integer, timestamptz, integer, timestamptz) from public, anon, authenticated;
revoke execute on function budgetbuddy.ai_reserve_window(integer, integer, integer, integer, timestamptz, integer, timestamptz, text, integer) from public, anon, authenticated;
revoke execute on function budgetbuddy.ai_settle(bigint, text, text, text, integer, integer, integer, text, integer, integer, integer) from public, anon, authenticated;

-- ai_usage: people read their own rows and nothing else. (The table has never had a write grant for them; this states it.)
revoke insert, update, delete, truncate on budgetbuddy.ai_usage from authenticated, anon;
grant select, insert, update on budgetbuddy.ai_usage to service_role;
