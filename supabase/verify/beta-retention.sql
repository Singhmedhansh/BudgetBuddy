-- Run privately in the SQL editor. Set the cohort window to the invite-only signup period.
-- Repeat use means asking Finn again during a completed week after a successful first import.
with cohort_window as (
  select '2026-12-01 00:00 Asia/Kolkata'::timestamptz as starts_at,
         '2026-12-08 00:00 Asia/Kolkata'::timestamptz as ends_at
), cohort as (
  select id from auth.users, cohort_window
  where created_at >= starts_at and created_at < ends_at
), first_import as (
  select j.created_by as user_id, min(j.committed_at) as imported_at
  from budgetbuddy.import_jobs j
  join cohort c on c.id = j.created_by
  where j.status = 'committed' and j.committed_at is not null
    and j.summary @@ '$.imported > 0'
  group by j.created_by
), useful_answer as (
  select distinct m.user_id
  from budgetbuddy.finn_messages m
  join first_import i on i.user_id = m.user_id
  where m.role = 'assistant' and m.feedback = 'up' and m.created_at >= i.imported_at
), weekly_retention as (
  select week, count(i.user_id) as eligible, count(i.user_id) filter (where exists (
    select 1 from budgetbuddy.finn_messages m
    where m.user_id = i.user_id and m.role = 'user'
      and m.created_at >= i.imported_at + (week - 1) * interval '7 days'
      and m.created_at < i.imported_at + week * interval '7 days'
  )) as returned
  from generate_series(2, 4) as weeks(week)
  left join first_import i on i.imported_at + week * interval '7 days' <= now()
  group by week
)
select 'Signups' as metric, count(*) as people, count(*) as eligible from cohort
union all
select 'First import', count(*), (select count(*) from cohort) from first_import
union all
select 'Useful Finn answer after import', count(*), (select count(*) from first_import) from useful_answer
union all
select 'Finn return in week ' || week, returned, eligible from weekly_retention;
