-- The chat UI can see only the signed-in person's own exemption.
grant select on budgetbuddy.finn_chat_quota_exemptions to authenticated;
create policy finn_read_own_chat_quota_exemption on budgetbuddy.finn_chat_quota_exemptions
  for select to authenticated using (user_id = (select auth.uid()));
