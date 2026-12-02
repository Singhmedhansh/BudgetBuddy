-- Reclassify existing imports without changing their account-side balances or
-- losing the original import fingerprints. A batch succeeds or rolls back together.
create function budgetbuddy.recategorize_imported_transactions(p_space uuid, p_ids uuid[], p_category uuid)
returns integer
language plpgsql security definer set search_path = '' as $$
declare
  original budgetbuddy.transactions;
  category_kind text;
  previous_category uuid;
  ledger_rows jsonb;
  replacement uuid;
  input_count integer;
  processed integer := 0;
  changed integer := 0;
begin
  if not coalesce(budgetbuddy.has_space_role(p_space, 'editor'), false) then
    raise exception 'Permission denied' using errcode = '42501';
  end if;
  input_count := cardinality(p_ids);
  if input_count is null or input_count not between 1 and 25 then
    raise exception 'Select up to 25 imported transactions' using errcode = '23514';
  end if;
  select c.kind::text into category_kind from budgetbuddy.categories c
    where c.id = p_category and c.space_id = p_space and c.archived_at is null for share;
  if category_kind is null or category_kind not in ('expense', 'income') then
    raise exception 'Choose an active expense or income category in this space' using errcode = '23514';
  end if;

  for original in select t.* from budgetbuddy.transactions t
    where t.space_id = p_space and t.id = any(p_ids)
    order by t.id for update
  loop
    if original.source <> 'import' or original.status <> 'posted'
       or original.type::text <> category_kind or original.reversal_of is not null or original.refund_of is not null
       or exists (select 1 from budgetbuddy.transactions r where r.reversal_of = original.id) then
      raise exception 'Select posted imports of the same type that have not been reversed' using errcode = '23514';
    end if;
    processed := processed + 1;
    select e.category_id into strict previous_category from budgetbuddy.ledger_entries e
      where e.transaction_id = original.id and e.category_id is not null;
    if previous_category = p_category then continue; end if;

    select jsonb_agg(jsonb_build_object('account_id', e.account_id, 'amount', e.amount,
        'category_id', case when e.category_id is not null then p_category else null end))
      into ledger_rows from budgetbuddy.ledger_entries e where e.transaction_id = original.id;
    perform budgetbuddy.reverse_transaction(original.id);
    replacement := budgetbuddy.post_transaction(
      p_space, original.type, original.occurred_at, original.currency, original.amount, ledger_rows,
      original.merchant, original.description, original.notes, 'posted', 'import',
      'recategorized:' || original.id::text, null
    );
    insert into budgetbuddy.audit_logs (space_id, actor, action, entity, entity_id, detail)
      values (p_space, (select auth.uid()), 'recategorize', 'transaction', original.id,
        jsonb_build_object('replacement', replacement, 'previous_category', previous_category, 'category', p_category));
    changed := changed + 1;
  end loop;
  if processed <> input_count then
    raise exception 'One or more transactions are unavailable' using errcode = '23514';
  end if;
  return changed;
end $$;

revoke all on function budgetbuddy.recategorize_imported_transactions(uuid, uuid[], uuid) from public, anon;
grant execute on function budgetbuddy.recategorize_imported_transactions(uuid, uuid[], uuid) to authenticated;
