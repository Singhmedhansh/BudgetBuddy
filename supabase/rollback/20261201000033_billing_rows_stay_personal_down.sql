alter policy billing_subscriptions_own on budgetbuddy.billing_subscriptions using (user_id = (select auth.uid()) or budgetbuddy.is_platform_admin());
alter policy billing_payments_own on budgetbuddy.billing_payments using (user_id = (select auth.uid()) or budgetbuddy.is_platform_admin());
alter policy billing_audit_own on budgetbuddy.billing_audit using (user_id = (select auth.uid()) or budgetbuddy.is_platform_admin());
