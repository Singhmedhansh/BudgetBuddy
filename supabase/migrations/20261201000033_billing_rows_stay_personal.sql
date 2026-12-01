-- The admin console reads customer billing through admin_customer_lookup and admin_growth_summary.
-- The signed-in billing screens rely on these policies to return only the person's own rows,
-- so an admin must not see everyone's through them.
alter policy billing_subscriptions_own on budgetbuddy.billing_subscriptions using (user_id = (select auth.uid()));
alter policy billing_payments_own on budgetbuddy.billing_payments using (user_id = (select auth.uid()));
alter policy billing_audit_own on budgetbuddy.billing_audit using (user_id = (select auth.uid()));
