-- Explicit per-user exemptions from Finn chat plan quotas. The burst guard still applies.
create table budgetbuddy.finn_chat_quota_exemptions (
  user_id uuid primary key references auth.users(id) on delete cascade
);
alter table budgetbuddy.finn_chat_quota_exemptions enable row level security;
revoke all on budgetbuddy.finn_chat_quota_exemptions from public, anon, authenticated;

create or replace function budgetbuddy.ai_reserve_window_for(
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

  if p_kind = 'chat' and exists (
    select 1 from budgetbuddy.finn_chat_quota_exemptions where user_id = me
  ) then
    insert into budgetbuddy.ai_usage (user_id, kind) values (me, p_kind) returning id into new_id;
    return jsonb_build_object('allowed', true, 'id', new_id);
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
