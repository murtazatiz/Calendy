-- Repeats and history (issue #9, D-012, D-020, D-030).
-- A repeating Reminder keeps its rule, the date a Fixed repeat counts from (repeat_anchor),
-- and its earliest unresolved occurrence (due_date). Each occurrence that is Done, Skipped,
-- Missed, Passed or changed to a one-off is recorded in reminder_history. The Reminder rules
-- in packages/core work out what to record; the functions here save it in one go.

alter table public.reminders
  add column repeat_kind text check (repeat_kind in ('fixed', 'rolling')),
  add column repeat_every smallint check (repeat_every between 1 and 999),
  add column repeat_unit text check (repeat_unit in ('day', 'week', 'month', 'year')),
  add column repeat_anchor date,
  add constraint reminders_repeat_complete check (
    (repeat_kind is null) = (repeat_every is null)
    and (repeat_kind is null) = (repeat_unit is null)
    and (repeat_kind is null or due_date is not null)
    and (repeat_kind is distinct from 'fixed' or repeat_anchor is not null)
  );

-- A new Fixed repeat counts from its first date unless told otherwise.
create function public.set_repeat_anchor()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.repeat_kind = 'fixed' and new.repeat_anchor is null then
    new.repeat_anchor := new.due_date;
  elsif new.repeat_kind is null then
    new.repeat_anchor := null;
  end if;
  return new;
end;
$$;

create trigger reminders_set_repeat_anchor
before insert or update of repeat_kind, repeat_anchor, due_date on public.reminders
for each row execute function public.set_repeat_anchor();

grant update (repeat_kind, repeat_every, repeat_unit, repeat_anchor) on public.reminders to authenticated;

create table public.reminder_history (
  id uuid primary key default gen_random_uuid(),
  reminder_id uuid not null references public.reminders (id) on delete cascade,
  due_date date not null,
  due_time time,
  outcome text not null check (outcome in ('done', 'skipped', 'missed', 'passed', 'moved')),
  at timestamptz not null default now(),
  by uuid default auth.uid() references public.profiles (id) on delete set null,
  constraint reminder_history_one_per_occurrence unique nulls not distinct (reminder_id, due_date, due_time)
);

create index reminder_history_reminder_idx on public.reminder_history (reminder_id, due_date desc);

comment on table public.reminder_history is 'What happened to each occurrence of a repeating Reminder.';

alter table public.reminder_history enable row level security;

-- History follows its Reminder: whoever can see the Reminder sees its history (the
-- Reminder's own rules apply inside these checks).
create policy "History is visible with its Reminder"
on public.reminder_history for select
to authenticated
using (exists (select 1 from public.reminders r where r.id = reminder_id));

create policy "People record history for Reminders they can see, in their own name"
on public.reminder_history for insert
to authenticated
with check (by = (select auth.uid()) and exists (select 1 from public.reminders r where r.id = reminder_id));

create policy "History can be undone by anyone who can see the Reminder"
on public.reminder_history for delete
to authenticated
using (exists (select 1 from public.reminders r where r.id = reminder_id));

revoke all on public.reminder_history from anon, authenticated;
grant select, delete on public.reminder_history to authenticated;
grant insert (reminder_id, due_date, due_time, outcome) on public.reminder_history to authenticated;

-- Records what happened to occurrences and moves the Reminder on, all at once. It runs
-- with the caller's own rights, so every access rule above still applies. `expected_due`
-- guards against two people acting on the same Reminder at once. `one_off` optionally
-- adds a one-off Reminder in the same step (for "change just this one").
create function public.resolve_occurrences(
  reminder uuid,
  expected_due date,
  entries jsonb,
  new_due date,
  one_off jsonb default null
)
returns void
language plpgsql
set search_path = ''
as $$
begin
  update public.reminders set due_date = new_due
  where id = reminder and due_date = expected_due and repeat_kind is not null;
  if not found then
    raise exception 'This Reminder has just changed. Reload and try again.' using errcode = 'P0003';
  end if;

  insert into public.reminder_history (reminder_id, due_date, due_time, outcome)
  select reminder, (e ->> 'due_date')::date, (e ->> 'due_time')::time, e ->> 'outcome'
  from jsonb_array_elements(entries) e
  on conflict on constraint reminder_history_one_per_occurrence do nothing;

  if one_off is not null then
    insert into public.reminders (
      household_id, assignee_id, is_private, title, notes, category, important, due_date, due_time
    )
    select
      (one_off ->> 'household_id')::uuid,
      (one_off ->> 'assignee_id')::uuid,
      coalesce((one_off ->> 'is_private')::boolean, false),
      one_off ->> 'title',
      one_off ->> 'notes',
      one_off ->> 'category',
      (one_off ->> 'important')::boolean,
      (one_off ->> 'due_date')::date,
      (one_off ->> 'due_time')::time;
  end if;
end;
$$;

-- Undoes one history entry (e.g. a Done tapped by mistake), putting that occurrence back.
create function public.undo_occurrence(entry uuid)
returns void
language plpgsql
set search_path = ''
as $$
declare
  undone record;
begin
  delete from public.reminder_history where id = entry
  returning reminder_id, due_date into undone;
  if not found then
    raise exception 'That has already been undone.' using errcode = 'P0002';
  end if;
  update public.reminders r
  set due_date = case when r.repeat_kind = 'rolling' then undone.due_date else least(r.due_date, undone.due_date) end
  where r.id = undone.reminder_id;
end;
$$;

revoke execute on function
  public.resolve_occurrences(uuid, date, jsonb, date, jsonb),
  public.undo_occurrence(uuid)
from public, anon;
grant execute on function
  public.resolve_occurrences(uuid, date, jsonb, date, jsonb),
  public.undo_occurrence(uuid)
to authenticated;

-- The history Today needs: occurrences resolved out of order (on or after the Reminder's
-- earliest unresolved one) and anything recorded in the last two days. It runs with the
-- reader's own rights, so the rules above apply.
create view public.current_history
with (security_invoker = true)
as
select h.*
from public.reminder_history h
join public.reminders r on r.id = h.reminder_id
where h.due_date >= r.due_date or h.at > now() - interval '2 days';

revoke all on public.current_history from anon;
grant select on public.current_history to authenticated;
