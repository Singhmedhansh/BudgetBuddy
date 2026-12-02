create table budgetbuddy.import_category_rules (
  space_id uuid not null references budgetbuddy.financial_spaces (id) on delete cascade,
  narration text not null check (char_length(narration) between 1 and 120),
  kind text not null check (kind in ('income', 'expense')),
  category_id uuid not null references budgetbuddy.categories (id) on delete cascade,
  primary key (space_id, narration, kind)
);

alter table budgetbuddy.import_category_rules enable row level security;
create policy import_category_rules_editor on budgetbuddy.import_category_rules
  for all to authenticated
  using (budgetbuddy.has_space_role(space_id, 'editor'))
  with check (
    budgetbuddy.has_space_role(space_id, 'editor')
    and exists (
      select 1 from budgetbuddy.categories c
      where c.id = category_id and c.space_id = import_category_rules.space_id
        and c.kind::text = import_category_rules.kind and c.archived_at is null
    )
  );
grant select, insert, update, delete on budgetbuddy.import_category_rules to authenticated;
