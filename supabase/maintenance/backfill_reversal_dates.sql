-- ONE-OFF, NOT A MIGRATION. Run by hand, only with the owner's approval, after migration 25.
-- Moves reversals recorded before migration 25 to the date of the transaction they cancel. Balances do not change
-- (no amounts change, and no existing account has balance_from); month-by-month reports do.

-- 1. Read-only: how many rows would move, and how many cross a month.
select count(*) as to_move,
       count(*) filter (where date_trunc('month', r.occurred_at) <> date_trunc('month', o.occurred_at)) as crossing_a_month
from budgetbuddy.transactions r
join budgetbuddy.transactions o on o.id = r.reversal_of
where r.occurred_at <> o.occurred_at;

-- 2. The change. Posted dates are protected by a trigger, which is switched off inside this one transaction.
begin;
alter table budgetbuddy.transactions disable trigger transactions_protect_posted;
update budgetbuddy.transactions r
   set occurred_at = o.occurred_at
  from budgetbuddy.transactions o
 where o.id = r.reversal_of and r.occurred_at <> o.occurred_at;
alter table budgetbuddy.transactions enable trigger transactions_protect_posted;
commit;
