drop index budgetbuddy.support_requests_queue;
drop policy "budgetbuddy support read platform owner" on storage.objects;
drop policy support_update_platform_owner on budgetbuddy.support_requests;
revoke update (status) on budgetbuddy.support_requests from authenticated;
drop policy support_read_platform_owner on budgetbuddy.support_requests;
