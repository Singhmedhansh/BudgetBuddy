-- Migration 25.
--   1. A reversal carries the date of the transaction it cancels, so it corrects the month the money was recorded in
--      instead of reducing this month's spending. When it was done is still kept in recorded_at.
--   2. accounts.balance_from: the start of the day the opening balance was entered. That balance already includes
--      everything earlier, so entries dated before it appear in reports but do not move the balance. Null (every account
--      that existed before this migration, and accounts opened at zero) keeps the old behaviour: every entry counts.

create or replace function budgetbuddy.reverse_transaction(p_txn uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare o budgetbuddy.transactions; t uuid;
begin
  select * into o from budgetbuddy.transactions where id = p_txn;
  if not found or not budgetbuddy.has_space_role(o.space_id, 'editor') then
    raise exception 'Transaction not found' using errcode = 'P0002';
  end if;
  if o.status <> 'posted' or o.reversal_of is not null then
    raise exception 'Only an original posted transaction can be reversed' using errcode = '23514';
  end if;
  if exists (select 1 from budgetbuddy.transactions where reversal_of = p_txn) then
    raise exception 'This transaction was already reversed' using errcode = '23514';
  end if;
  if exists (
    select 1 from budgetbuddy.transactions r
    where r.refund_of = p_txn and r.status = 'posted'
      and not exists (select 1 from budgetbuddy.transactions v where v.reversal_of = r.id)
  ) then
    raise exception 'Reverse the refund of this expense first' using errcode = '23514';
  end if;
  insert into budgetbuddy.transactions
    (space_id, type, status, occurred_at, currency, amount, description, source, reversal_of, created_by)
  values (o.space_id, o.type, 'posted', o.occurred_at, o.currency, o.amount, 'Reversal', 'manual', o.id, (select auth.uid()))
  returning id into t;
  insert into budgetbuddy.ledger_entries (transaction_id, space_id, account_id, category_id, amount)
    select t, space_id, account_id, category_id, -amount from budgetbuddy.ledger_entries where transaction_id = p_txn;
  insert into budgetbuddy.audit_logs (space_id, actor, action, entity, entity_id)
    values (o.space_id, (select auth.uid()), 'reverse', 'transaction', o.id);
  return t;
end $$;

alter table budgetbuddy.accounts add column if not exists balance_from timestamptz;

create or replace view budgetbuddy.account_balances with (security_invoker = true) as
  select e.account_id, e.space_id, coalesce(sum(e.amount), 0)::bigint as ledger_balance
  from budgetbuddy.ledger_entries e
  join budgetbuddy.transactions t on t.id = e.transaction_id and t.status = 'posted'
  join budgetbuddy.accounts a on a.id = e.account_id
  where a.balance_from is null or t.occurred_at >= a.balance_from
  group by e.account_id, e.space_id;
