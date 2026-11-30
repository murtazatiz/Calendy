-- A medicine added part-way through a day starts with the doses still to come that day,
-- so earlier ones are never Missed (issue #16). Local time on its first day.
alter table public.reminders add column first_dose_after time;
grant update (first_dose_after) on public.reminders to authenticated;
