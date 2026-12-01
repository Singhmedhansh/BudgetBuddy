-- This shared Auth project can have its own admins. FinTrack accepts only its verified owner.
create or replace function budgetbuddy.is_platform_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from auth.users u
    where u.id = (select auth.uid())
      and lower(to_jsonb(u)->>'email') = 'singhmedhansh07@gmail.com'
      and to_jsonb(u)->>'email_confirmed_at' is not null
  )
$$;

create table budgetbuddy.product_activity_days (
  user_id uuid not null references budgetbuddy.profiles(user_id) on delete cascade,
  day date not null,
  primary key (day, user_id)
);
alter table budgetbuddy.product_activity_days enable row level security;
revoke all on budgetbuddy.product_activity_days from public, anon, authenticated;
create index on budgetbuddy.product_activity_days (user_id);

create function budgetbuddy.record_product_activity() returns void
language sql security definer set search_path = '' as $$
  insert into budgetbuddy.product_activity_days (user_id, day)
  select p.user_id, (now() at time zone 'Asia/Kolkata')::date
  from budgetbuddy.profiles p
  where p.user_id = (select auth.uid()) and p.onboarding_completed_at is not null
  on conflict do nothing
$$;
revoke all on function budgetbuddy.record_product_activity() from public, anon;
grant execute on function budgetbuddy.record_product_activity() to authenticated;

create table budgetbuddy.social_posts (
  id uuid primary key default gen_random_uuid(),
  channel text not null check (channel in ('instagram', 'x')),
  title text not null check (char_length(title) between 1 and 100),
  caption text not null default '' check (char_length(caption) <= 3000),
  status text not null default 'draft' check (status in ('draft', 'approved', 'published')),
  published_url text check (
    char_length(published_url) <= 500 and
    ((channel = 'instagram' and published_url ~ '^https://(www\.)?instagram\.com/(p|reel)/[A-Za-z0-9_-]+/?$')
      or (channel = 'x' and published_url ~ '^https://(www\.)?(x|twitter)\.com/[A-Za-z0-9_]+/status/[0-9]+/?$'))
  ),
  impressions integer check (impressions >= 0),
  engagements integer check (engagements >= 0),
  link_clicks integer check (link_clicks >= 0),
  created_at timestamptz not null default now(),
  check (status <> 'published' or published_url is not null)
);
alter table budgetbuddy.social_posts enable row level security;
revoke all on budgetbuddy.social_posts from public, anon, authenticated;
grant select, insert, update on budgetbuddy.social_posts to authenticated;
create policy social_posts_owner on budgetbuddy.social_posts for all to authenticated
  using ((select budgetbuddy.is_platform_admin())) with check ((select budgetbuddy.is_platform_admin()));

create function budgetbuddy.admin_growth_summary(p_days integer default 30) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  d integer := least(greatest(coalesce(p_days, 30), 1), 90);
  today date := (now() at time zone 'Asia/Kolkata')::date;
  first_day date := today - (d - 1);
  since timestamptz := first_day::timestamp at time zone 'Asia/Kolkata';
  result jsonb;
begin
  if not budgetbuddy.is_platform_admin() then raise exception 'Not allowed' using errcode = '42501'; end if;
  with members as (
    select p.user_id, p.created_at, p.onboarding_completed_at
    from budgetbuddy.profiles p join auth.users u on u.id = p.user_id
    where to_jsonb(u)->>'email_confirmed_at' is not null
  ), joined as (
    select user_id, onboarding_completed_at from members where created_at >= since
  ), active as (
    select day, count(*) as users from budgetbuddy.product_activity_days
    where day >= first_day group by day
  ), signups as (
    select (created_at at time zone 'Asia/Kolkata')::date as day, count(*) as users
    from members where created_at >= since group by 1
  ), payments as (
    select currency,
      count(*) filter (where status in ('captured', 'partially_refunded', 'refunded')) as successful,
      count(*) filter (where status = 'failed') as failed,
      count(*) filter (where status in ('partially_refunded', 'refunded')) as refunded,
      coalesce(sum(amount_minor) filter (where status in ('captured', 'partially_refunded', 'refunded')), 0)::text as gross_minor,
      case when count(*) filter (where status = 'partially_refunded') = 0
        then coalesce(sum(amount_minor) filter (where status = 'captured'), 0)::text end as net_minor
    from budgetbuddy.billing_payments where coalesce(paid_at, created_at) >= since group by currency
  )
  select jsonb_build_object(
    'today', today,
    'daily', (select jsonb_agg(jsonb_build_object('day', first_day + g.i, 'active', coalesce(a.users, 0),
      'signups', coalesce(s.users, 0)) order by g.i)
      from generate_series(0, d - 1) as g(i)
      left join active a on a.day = first_day + g.i left join signups s on s.day = first_day + g.i),
    'tracked_from', (select min(day) from budgetbuddy.product_activity_days),
    'weekly_active', (select count(distinct user_id) from budgetbuddy.product_activity_days where day >= today - 6),
    'monthly_active', (select count(distinct user_id) from budgetbuddy.product_activity_days where day >= today - 29),
    'returning_active', (select count(*) from (select user_id from budgetbuddy.product_activity_days
      where day >= first_day group by user_id having count(*) > 1) as returning_users),
    'signups', (select count(*) from joined),
    'onboarded', (select count(*) from joined where onboarding_completed_at is not null),
    'first_account', (select count(*) from joined j where exists (
      select 1 from budgetbuddy.financial_spaces fs join budgetbuddy.accounts a on a.space_id = fs.id
      where fs.created_by = j.user_id and not fs.is_sample)),
    'first_transaction', (select count(*) from joined j where exists (
      select 1 from budgetbuddy.transactions t join budgetbuddy.financial_spaces fs on fs.id = t.space_id
      where t.created_by = j.user_id and not fs.is_sample and t.status = 'posted' and t.type <> 'adjustment')),
    'first_finn', (select count(*) from joined j where exists (
      select 1 from budgetbuddy.finn_messages m where m.user_id = j.user_id and m.role = 'user')),
    'trials', (select count(*) from budgetbuddy.entitlements where plan = 'pro' and status = 'trialing' and current_period_end > now()),
    'paid_active', (select count(*) from budgetbuddy.entitlements where plan = 'pro' and status = 'active' and current_period_end > now()),
    'payments', coalesce((select jsonb_agg(to_jsonb(p) order by p.currency) from payments p), '[]'::jsonb)
  ) into result;
  return result;
end $$;
revoke all on function budgetbuddy.admin_growth_summary(integer) from public, anon;
grant execute on function budgetbuddy.admin_growth_summary(integer) to authenticated;

-- Only public campaign identifiers are compared. Return aggregate counts for the requested posts.
create function budgetbuddy.admin_campaign_counts(p_post_ids uuid[]) returns table(post_id uuid, signups bigint, activated bigint)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not budgetbuddy.is_platform_admin() then raise exception 'Not allowed' using errcode = '42501'; end if;
  return query
    select s.id, count(p.user_id), count(p.onboarding_completed_at)
    from budgetbuddy.social_posts s
    left join auth.users u on to_jsonb(u)->'raw_user_meta_data'->>'fintrack_campaign' = s.id::text
      and to_jsonb(u)->>'email_confirmed_at' is not null
    left join budgetbuddy.profiles p on p.user_id = u.id and p.created_at >= s.created_at
    where s.id = any(p_post_ids[1:25]) group by s.id;
end $$;
revoke all on function budgetbuddy.admin_campaign_counts(uuid[]) from public, anon;
grant execute on function budgetbuddy.admin_campaign_counts(uuid[]) to authenticated;
