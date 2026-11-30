-- The views (issues #10 to #12).

-- Weeks start on Monday unless the person chooses Sunday (D-072). 0 = Sunday, 1 = Monday.
alter table public.profiles add column week_start smallint not null default 1 check (week_start in (0, 1));

-- The List shows what was Done in the last 7 days, so keep 8 days of recent history to hand
-- (a day's margin for time zones).
create or replace view public.current_history
with (security_invoker = true)
as
select h.*
from public.reminder_history h
join public.reminders r on r.id = h.reminder_id
where h.due_date >= r.due_date or h.at > now() - interval '8 days';
