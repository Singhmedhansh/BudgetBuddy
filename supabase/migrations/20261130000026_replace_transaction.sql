-- Keep correction and replacement in the same database transaction.
create function budgetbuddy.replace_transaction(
  p_original uuid, p_space uuid, p_type budgetbuddy.txn_type,
  p_occurred_at timestamptz, p_currency text, p_amount bigint, p_entries jsonb,
  p_merchant text, p_description text, p_notes text,
  p_external_id text, p_refund_of uuid
) returns uuid
language plpgsql security invoker set search_path = '' as $$
declare original budgetbuddy.transactions;
begin
  if not budgetbuddy.has_space_role(p_space, 'editor') then
    raise exception 'permission denied' using errcode = '42501';
  end if;
  select * into original from budgetbuddy.transactions
    where id = p_original and space_id = p_space for update;
  if not found or original.type not in ('expense', 'income', 'transfer')
    or original.type <> p_type or original.currency <> p_currency
    or original.refund_of is not null or p_refund_of is not null then
    raise exception 'Transaction cannot be replaced' using errcode = '23514';
  end if;
  perform budgetbuddy.reverse_transaction(p_original);
  return budgetbuddy.post_transaction(
    p_space, p_type, p_occurred_at, p_currency, p_amount, p_entries,
    p_merchant, p_description, coalesce(p_notes, original.notes),
    p_external_id => p_external_id
  );
end $$;

revoke all on function budgetbuddy.replace_transaction(uuid, uuid, budgetbuddy.txn_type, timestamptz, text, bigint, jsonb, text, text, text, text, uuid) from public, anon;
grant execute on function budgetbuddy.replace_transaction(uuid, uuid, budgetbuddy.txn_type, timestamptz, text, bigint, jsonb, text, text, text, text, uuid) to authenticated;
