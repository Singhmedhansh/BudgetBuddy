-- Rollback of migration 22. The application then has no durable limit and fails closed on the home-page demo and on Finn's auto-save.
drop function if exists budgetbuddy.rate_limit_hit(text, text, text, integer);
drop table if exists budgetbuddy.rate_limits;
