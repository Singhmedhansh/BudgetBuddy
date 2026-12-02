-- Read-only verification of a FinTrack database after migrations 1 to 22 (or any later one). Run it in the Supabase SQL editor or with psql
-- against a project, e.g. after `supabase db push`. It changes nothing.
--
--   EXPECTED RESULT: zero rows. Every row returned is a problem, with `check` saying which and `detail` naming it.
--
-- It is also run, as a test, against a freshly migrated in-process database (src/db/verify.test.ts), so the script itself stays correct.
-- If you add a function that signed-in people are meant to call, add its name to `client_callable` below in the same change.

with
client_callable(name) as (values
  ('accept_invite'),('ai_quota'),('ai_quota_window'),('ai_usage_summary'),('assert_transaction_balanced'),('billing_current_plan'),
  ('check_debt_terms'),('check_entry_space'),('check_import_job'),('check_recurring_item'),('commit_import'),('create_invite'),('create_space'),
  ('delete_my_data'),('delete_sample_space'),('deletion_blockers'),('ensure_profile'),('finn_whatsapp_start'),('guard_entry_insert'),
  ('guard_goal_contribution'),('has_space_role'),('is_platform_admin'),('list_members'),('post_transaction'),('protect_posted_transaction'),
  ('remove_member'),('replace_transaction'),('reverse_transaction'),('revoke_invite'),('role_rank'),('set_member_role'),('settle_recurring_item'),
  ('submit_help_feedback'),('submit_support_request'),('transfer_ownership'),('try_uuid'),
  ('admin_campaign_counts'),('admin_growth_summary'),('record_product_activity'),
  ('admin_customer_lookup'),('admin_mark_finn_reviewed'),('recategorize_imported_transactions')
),
anon_callable(name) as (values
  ('assert_transaction_balanced'),('check_debt_terms'),('check_entry_space'),('check_import_job'),('check_recurring_item'),('guard_entry_insert'),
  ('guard_goal_contribution'),('protect_posted_transaction'),('role_rank'),('submit_help_feedback'),('submit_support_request'),('try_uuid')
),
server_only(name) as (values
  ('ai_reserve'),('ai_reserve_plan'),('ai_reserve_window'),('ai_settle'),('ai_reserve_window_for'),('ai_settle_for'),('rate_limit_hit'),
  ('billing_apply_event'),('billing_sweep_expired'),('billing_redeem_for_subscription')
),
fns as (
  select p.oid, p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'budgetbuddy'
),
tbl as (
  select c.oid, c.relname, c.relrowsecurity from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'budgetbuddy' and c.relkind = 'r'
)
-- 1. every table has row-level security
select 'table without row-level security' as "check", relname as detail from tbl where not relrowsecurity
union all
-- 2. signed-in people can run only the functions meant for them
select 'function callable by signed-in people but not in the allow-list', proname from fns
  where has_function_privilege('authenticated', oid, 'execute') and proname not in (select name from client_callable)
union all
select 'function callable by anonymous visitors but not in the allow-list', proname from fns
  where has_function_privilege('anon', oid, 'execute') and proname not in (select name from anon_callable)
union all
-- 3. the server-only functions are closed to every client role (a missing function is fine: an older database)
select 'server-only function callable by a client role (' || r || ')', proname
  from fns, (values ('anon'),('authenticated')) as roles(r)
  where proname in (select name from server_only) and has_function_privilege(r, oid, 'execute')
union all
-- 4. nobody but the server writes the allowance and the counters
select 'client role can write ' || t.relname, r || ':' || priv
  from tbl t, (values ('anon'),('authenticated')) as roles(r), (values ('INSERT'),('UPDATE'),('DELETE'),('TRUNCATE')) as privs(priv)
  where t.relname in ('ai_usage','rate_limits','entitlements','billing_subscriptions','billing_payments','billing_audit','payment_events')
    and has_table_privilege(r, t.oid, priv)
union all
select 'client role can read rate_limits', r
  from tbl t cross join (values ('anon'),('authenticated')) as roles(r)
  where t.relname = 'rate_limits' and has_table_privilege(r, t.oid, 'SELECT')
union all
-- 5. what the latest migrations add is really there
select 'missing column from migration 20 (statement balance)', 'import_jobs.statement_closing_minor'
  where not exists (select 1 from information_schema.columns where table_schema = 'budgetbuddy' and table_name = 'import_jobs' and column_name = 'statement_closing_minor')
union all
select 'missing function from migration 21', f from (values ('ai_reserve_window_for'),('ai_settle_for')) as x(f)
  where not exists (select 1 from fns where proname = x.f)
union all
select 'missing function from migration 22', 'rate_limit_hit' where not exists (select 1 from fns where proname = 'rate_limit_hit')
union all
select 'missing table from migration 22', 'rate_limits' where not exists (select 1 from tbl where relname = 'rate_limits');
