drop function budgetbuddy.record_product_activity();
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
