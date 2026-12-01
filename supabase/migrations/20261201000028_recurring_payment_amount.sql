create function budgetbuddy.settle_recurring_item(p_item uuid, p_due date, p_paid_on date, p_occurred_at timestamptz, p_amount bigint)
returns uuid
language plpgsql security invoker set search_path = '' as $$
declare i budgetbuddy.recurring_items; t uuid; entries jsonb; paid_amount bigint;
begin
  select * into i from budgetbuddy.recurring_items where id = p_item;
  if not found then raise exception 'Item not found' using errcode = 'P0002'; end if;
  if i.status <> 'active' then raise exception 'Only an active item can be settled' using errcode = '23514'; end if;
  if i.account_id is null or i.category_id is null then
    raise exception 'Choose an account and category for this item first' using errcode = '23514';
  end if;
  if p_due < i.first_due or (i.ends_on is not null and p_due > i.ends_on) then
    raise exception 'That due date is outside this item''s schedule' using errcode = '23514';
  end if;
  if exists (select 1 from budgetbuddy.recurring_payments where item_id = p_item and due_date = p_due) then
    raise exception 'already_settled' using errcode = '23505';
  end if;

  paid_amount := coalesce(p_amount, i.amount);
  if paid_amount <= 0 then raise exception 'Enter an amount greater than zero' using errcode = '23514'; end if;

  if i.kind = 'income' then
    entries := jsonb_build_array(
      jsonb_build_object('account_id', i.account_id, 'amount', paid_amount),
      jsonb_build_object('category_id', i.category_id, 'amount', -paid_amount));
  else
    entries := jsonb_build_array(
      jsonb_build_object('account_id', i.account_id, 'amount', -paid_amount),
      jsonb_build_object('category_id', i.category_id, 'amount', paid_amount));
  end if;

  t := budgetbuddy.post_transaction(
    i.space_id, case when i.kind = 'income' then 'income'::budgetbuddy.txn_type else 'expense'::budgetbuddy.txn_type end,
    p_occurred_at, i.currency, paid_amount, entries, i.name, null, null);
  insert into budgetbuddy.recurring_payments (item_id, space_id, due_date, paid_on, transaction_id)
    values (p_item, i.space_id, p_due, p_paid_on, t);
  return t;
end $$;

revoke all on function budgetbuddy.settle_recurring_item(uuid, date, date, timestamptz, bigint) from public, anon;
grant execute on function budgetbuddy.settle_recurring_item(uuid, date, date, timestamptz, bigint) to authenticated;

-- Preserve existing callers that settle the scheduled amount.
create or replace function budgetbuddy.settle_recurring_item(p_item uuid, p_due date, p_paid_on date, p_occurred_at timestamptz)
returns uuid
language sql security invoker set search_path = '' as $$
  select budgetbuddy.settle_recurring_item(p_item, p_due, p_paid_on, p_occurred_at, null::bigint);
$$;
