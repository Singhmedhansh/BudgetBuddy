drop function budgetbuddy.admin_mark_finn_reviewed(bigint);
drop function budgetbuddy.admin_customer_lookup(text);
drop trigger audit_finn_review on budgetbuddy.finn_messages;
drop trigger audit_social_post on budgetbuddy.social_posts;
drop trigger audit_support_status on budgetbuddy.support_requests;
drop function budgetbuddy.record_admin_change();
drop table budgetbuddy.admin_audit_events;
