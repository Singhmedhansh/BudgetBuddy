alter type budgetbuddy.account_type add value if not exists 'loan';

create or replace function budgetbuddy.check_debt_terms() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (
    select 1 from budgetbuddy.accounts a
    where a.id = new.account_id and a.space_id = new.space_id
      and a.type::text in ('credit_card', 'loan', 'other_liability')
  ) then
    raise exception 'Debt terms apply only to a credit card or liability account in the same space' using errcode = '23514';
  end if;
  return new;
end $$;
