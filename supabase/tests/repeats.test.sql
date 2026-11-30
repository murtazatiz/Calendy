-- Repeats and history (issue #9): who can record, see and undo what happened to an occurrence.
begin;
create extension if not exists pgtap with schema extensions;
select plan(14);

insert into auth.users (id, email)
values
  ('11111111-1111-1111-1111-111111111111', 'asha@example.com'),
  ('22222222-2222-2222-2222-222222222222', 'ravi@example.com'),
  ('44444444-4444-4444-4444-444444444444', 'dev@example.com');
insert into public.profiles (id, name, username, colour)
values
  ('11111111-1111-1111-1111-111111111111', 'Asha', 'asha', 'teal'),
  ('22222222-2222-2222-2222-222222222222', 'Ravi', 'ravi', 'leaf'),
  ('44444444-4444-4444-4444-444444444444', 'Dev', 'dev', 'cocoa');
insert into public.households (id, name, created_by)
values ('aaaaaaaa-0000-0000-0000-000000000000', 'Home', '11111111-1111-1111-1111-111111111111');
insert into public.household_members (household_id, person_id)
values
  ('aaaaaaaa-0000-0000-0000-000000000000', '11111111-1111-1111-1111-111111111111'),
  ('aaaaaaaa-0000-0000-0000-000000000000', '22222222-2222-2222-2222-222222222222');

create function pg_temp.act_as(person text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', person, 'role', 'authenticated')::text, true);
$$;

set local role authenticated;
select pg_temp.act_as('11111111-1111-1111-1111-111111111111');

insert into public.reminders (id, household_id, title, category, important, due_date, repeat_kind, repeat_every, repeat_unit)
values
  ('bbbbbbbb-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000000', 'Rent', 'bill', true, '2026-10-15', 'fixed', 1, 'month'),
  ('bbbbbbbb-0000-0000-0000-000000000002', 'aaaaaaaa-0000-0000-0000-000000000000', 'AC service', 'servicing', false, '2026-06-01', 'rolling', 6, 'month');
insert into public.reminders (id, household_id, title, category, important, due_date, repeat_kind, repeat_every, repeat_unit, is_private)
values ('bbbbbbbb-0000-0000-0000-000000000003', 'aaaaaaaa-0000-0000-0000-000000000000', 'Asha''s yoga', 'todo', false, '2026-12-01', 'fixed', 1, 'day', true);

select is(
  (select repeat_anchor from public.reminders where title = 'Rent'), '2026-10-15'::date,
  'A Fixed repeat counts from its first date'
);
select throws_ok(
  $$ insert into public.reminders (household_id, title, category, important, repeat_kind, repeat_every, repeat_unit)
     values ('aaaaaaaa-0000-0000-0000-000000000000', 'No date', 'todo', false, 'fixed', 1, 'day') $$,
  '23514', null,
  'A repeat needs a first date'
);

-- Ravi pays November's rent while October's is still unpaid.
select pg_temp.act_as('22222222-2222-2222-2222-222222222222');
select lives_ok(
  $$ select public.resolve_occurrences('bbbbbbbb-0000-0000-0000-000000000001', '2026-10-15',
       '[{"due_date": "2026-11-15", "due_time": null, "outcome": "done"}]', '2026-10-15') $$,
  'A Member can mark an occurrence Done'
);
select results_eq(
  $$ select due_date, outcome, by from public.reminder_history $$,
  $$ values ('2026-11-15'::date, 'done'::text, '22222222-2222-2222-2222-222222222222'::uuid) $$,
  'The history records which occurrence, what happened and who did it'
);
select throws_ok(
  $$ select public.resolve_occurrences('bbbbbbbb-0000-0000-0000-000000000001', '2026-09-15',
       '[{"due_date": "2026-10-15", "due_time": null, "outcome": "done"}]', '2026-12-15') $$,
  'P0003', null,
  'Acting on an out-of-date view of a Reminder is refused'
);
select throws_ok(
  $$ insert into public.reminder_history (reminder_id, due_date, outcome, by)
     values ('bbbbbbbb-0000-0000-0000-000000000001', '2026-12-15', 'done', '11111111-1111-1111-1111-111111111111') $$,
  '42501', null,
  'Nobody can record history in someone else''s name'
);

-- Private Reminders keep their history private too.
select is_empty($$ select 1 from public.reminders where title = 'Asha''s yoga' $$, 'Ravi cannot see Asha''s Private repeat');
select throws_ok(
  $$ select public.resolve_occurrences('bbbbbbbb-0000-0000-0000-000000000003', '2026-12-01',
       '[{"due_date": "2026-12-01", "due_time": null, "outcome": "done"}]', '2026-12-02') $$,
  'P0003', null,
  'and cannot record anything on it'
);

-- Dev is outside the Household.
select pg_temp.act_as('44444444-4444-4444-4444-444444444444');
select is_empty($$ select 1 from public.reminder_history $$, 'A non-Member sees none of the history');
select throws_ok(
  $$ select public.resolve_occurrences('bbbbbbbb-0000-0000-0000-000000000001', '2026-10-15',
       '[{"due_date": "2026-10-15", "due_time": null, "outcome": "done"}]', '2026-12-15') $$,
  'P0003', null,
  'A non-Member cannot mark anything Done'
);

-- Undo puts the occurrence back.
select pg_temp.act_as('22222222-2222-2222-2222-222222222222');
select lives_ok($$ select public.undo_occurrence((select id from public.reminder_history limit 1)) $$, 'A Member can undo');
select is_empty($$ select 1 from public.reminder_history $$, 'The entry is gone');

-- A Rolling repeat done, then undone, goes back to its date.
select lives_ok(
  $$ select public.resolve_occurrences('bbbbbbbb-0000-0000-0000-000000000002', '2026-06-01',
       '[{"due_date": "2026-06-01", "due_time": null, "outcome": "done"}]', '2026-12-20',
       '{"household_id": "aaaaaaaa-0000-0000-0000-000000000000", "assignee_id": "22222222-2222-2222-2222-222222222222", "title": "Extra AC check", "category": "servicing", "important": false, "due_date": "2026-06-25"}') $$,
  'Recording can add a one-off Reminder in the same step'
);
select pg_temp.act_as('22222222-2222-2222-2222-222222222222');
select public.undo_occurrence((select id from public.reminder_history where reminder_id = 'bbbbbbbb-0000-0000-0000-000000000002'));
select results_eq(
  $$ select (select due_date from public.reminders where title = 'AC service'), (select count(*)::int from public.reminders where title = 'Extra AC check') $$,
  $$ values ('2026-06-01'::date, 1) $$,
  'Undoing a Rolling Done puts its date back (the one-off stays)'
);

select * from finish();
rollback;
