-- record_product_activity now says whether it recorded a new day (true) or the day was already on record (false), so the server
-- can send one "active day" analytics milestone per person per day.
drop function budgetbuddy.record_product_activity();
create function budgetbuddy.record_product_activity() returns boolean
language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  insert into budgetbuddy.product_activity_days (user_id, day)
  select p.user_id, (now() at time zone 'Asia/Kolkata')::date
  from budgetbuddy.profiles p
  where p.user_id = (select auth.uid()) and p.onboarding_completed_at is not null
  on conflict do nothing;
  get diagnostics n = row_count;
  return n > 0;
end $$;
revoke all on function budgetbuddy.record_product_activity() from public, anon;
grant execute on function budgetbuddy.record_product_activity() to authenticated;
