drop function budgetbuddy.admin_campaign_counts(uuid[]);
drop function budgetbuddy.admin_growth_summary(integer);
drop function budgetbuddy.record_product_activity();
drop table budgetbuddy.social_posts;
drop table budgetbuddy.product_activity_days;

create or replace function budgetbuddy.is_platform_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from budgetbuddy.platform_admins where user_id = (select auth.uid()))
$$;
