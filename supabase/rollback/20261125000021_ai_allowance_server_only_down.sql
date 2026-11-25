-- Rollback of migration 21. Re-opens the client-callable reserve/settle functions (which is the audited bypass, so only roll back
-- together with the previous application version, which calls them as the signed-in person).
drop function if exists budgetbuddy.ai_settle_for(uuid, bigint, text, text, text, integer, integer, integer, text, integer, integer, integer);
drop function if exists budgetbuddy.ai_reserve_window_for(uuid, integer, integer, integer, integer, timestamptz, integer, timestamptz, text, integer);
grant execute on function budgetbuddy.ai_reserve(integer, integer) to authenticated;
grant execute on function budgetbuddy.ai_reserve_plan(integer, integer, timestamptz, integer, timestamptz) to authenticated;
grant execute on function budgetbuddy.ai_reserve_window(integer, integer, integer, integer, timestamptz, integer, timestamptz, text, integer) to authenticated;
grant execute on function budgetbuddy.ai_settle(bigint, text, text, text, integer, integer, integer, text, integer, integer, integer) to authenticated;
revoke insert, update on budgetbuddy.ai_usage from service_role;
