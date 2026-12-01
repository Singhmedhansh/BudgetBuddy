create policy support_read_platform_owner on budgetbuddy.support_requests
  for select to authenticated using ((select budgetbuddy.is_platform_admin()));

grant update (status) on budgetbuddy.support_requests to authenticated;
create policy support_update_platform_owner on budgetbuddy.support_requests
  for update to authenticated
  using ((select budgetbuddy.is_platform_admin()))
  with check ((select budgetbuddy.is_platform_admin()));

create policy "budgetbuddy support read platform owner" on storage.objects
  for select to authenticated
  using (bucket_id = 'budgetbuddy-support' and (select budgetbuddy.is_platform_admin()));

create index support_requests_queue on budgetbuddy.support_requests (status, created_at desc, id);
