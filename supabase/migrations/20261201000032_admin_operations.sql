create table budgetbuddy.admin_audit_events (
  id bigint generated always as identity primary key,
  actor_id uuid references auth.users(id) on delete set null,
  action text not null,
  resource_id text not null,
  previous_status text,
  new_status text,
  created_at timestamptz not null default now()
);
alter table budgetbuddy.admin_audit_events enable row level security;
revoke all on budgetbuddy.admin_audit_events from public, anon, authenticated;
grant select on budgetbuddy.admin_audit_events to authenticated;
create policy admin_audit_read_owner on budgetbuddy.admin_audit_events
  for select to authenticated using ((select budgetbuddy.is_platform_admin()));

create function budgetbuddy.record_admin_change() returns trigger
language plpgsql security definer set search_path = '' as $$
declare action_name text; previous text; next_status text;
begin
  if tg_table_name = 'support_requests' then
    action_name := 'support.status_changed';
    previous := old.status;
    next_status := new.status;
  elsif tg_table_name = 'social_posts' then
    action_name := case when tg_op = 'INSERT' then 'social.created' else 'social.updated' end;
    if tg_op = 'UPDATE' then previous := old.status; end if;
    next_status := new.status;
  else
    action_name := 'finn.reviewed';
  end if;
  insert into budgetbuddy.admin_audit_events (actor_id, action, resource_id, previous_status, new_status)
  values (auth.uid(), action_name, new.id::text, previous, next_status);
  return new;
end $$;
revoke all on function budgetbuddy.record_admin_change() from public, anon, authenticated;

create trigger audit_support_status after update of status on budgetbuddy.support_requests
  for each row when (old.status is distinct from new.status) execute function budgetbuddy.record_admin_change();
create trigger audit_social_post after insert or update on budgetbuddy.social_posts
  for each row execute function budgetbuddy.record_admin_change();
create trigger audit_finn_review after update of reviewed_at on budgetbuddy.finn_messages
  for each row when (old.reviewed_at is null and new.reviewed_at is not null)
  execute function budgetbuddy.record_admin_change();

-- FinTrack profiles delimit the directory in the shared Supabase Auth project.
create function budgetbuddy.admin_customer_lookup(p_email text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare target uuid; result jsonb;
begin
  if not budgetbuddy.is_platform_admin() then raise exception 'Not allowed' using errcode = '42501'; end if;
  if p_email is null or char_length(p_email) > 254 then return null; end if;
  select p.user_id, jsonb_build_object(
    'email', to_jsonb(u)->>'email',
    'verified', to_jsonb(u)->>'email_confirmed_at' is not null,
    'created_at', p.created_at, 'onboarded_at', p.onboarding_completed_at, 'country', p.country,
    'last_active', (select max(a.day) from budgetbuddy.product_activity_days a where a.user_id = p.user_id),
    'plan', case when exists (select 1 from budgetbuddy.entitlements e where e.user_id = p.user_id and e.plan = 'pro'
      and ((e.status in ('active', 'trialing', 'canceled') and e.current_period_end > now())
        or (e.status = 'past_due' and e.current_period_end + interval '7 days' > now()))) then 'pro' else 'free' end
  ) into target, result
  from budgetbuddy.profiles p join auth.users u on u.id = p.user_id
  where lower(to_jsonb(u)->>'email') = lower(trim(p_email))
  order by p.created_at, p.user_id limit 1;
  if target is null then return null; end if;
  return result || jsonb_build_object(
    'subscriptions', (select coalesce(jsonb_agg(s order by s.created_at desc), '[]'::jsonb) from (
      select provider, provider_subscription_id, status, currency, amount_minor, interval, current_period_end, cancel_at_period_end, created_at
      from budgetbuddy.billing_subscriptions where user_id = target order by created_at desc, id limit 10
    ) s),
    'payments', (select coalesce(jsonb_agg(p order by p.created_at desc), '[]'::jsonb) from (
      select provider, provider_payment_id, status, currency, amount_minor, paid_at, created_at
      from budgetbuddy.billing_payments where user_id = target order by created_at desc, id limit 20
    ) p)
  );
end $$;
revoke all on function budgetbuddy.admin_customer_lookup(text) from public, anon;
grant execute on function budgetbuddy.admin_customer_lookup(text) to authenticated;

create function budgetbuddy.admin_mark_finn_reviewed(p_id bigint) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  if not budgetbuddy.is_platform_admin() then raise exception 'Not allowed' using errcode = '42501'; end if;
  update budgetbuddy.finn_messages set reviewed_at = now()
  where id = p_id and feedback = 'down' and reviewed_at is null;
  return found;
end $$;
revoke all on function budgetbuddy.admin_mark_finn_reviewed(bigint) from public, anon;
grant execute on function budgetbuddy.admin_mark_finn_reviewed(bigint) to authenticated;
