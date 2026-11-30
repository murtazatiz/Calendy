-- Medicine Stock (issue #17): counts down on Done only, back up on undo; refills are noted.
begin;
create extension if not exists pgtap with schema extensions;
select plan(7);

insert into auth.users (id, email) values ('11111111-1111-1111-1111-111111111111', 'asha@example.com');
insert into public.profiles (id, name, username, colour) values ('11111111-1111-1111-1111-111111111111', 'Asha', 'asha', 'teal');
insert into public.households (id, name, created_by) values ('aaaaaaaa-0000-0000-0000-000000000000', 'Home', '11111111-1111-1111-1111-111111111111');
insert into public.household_members (household_id, person_id) values ('aaaaaaaa-0000-0000-0000-000000000000', '11111111-1111-1111-1111-111111111111');

create function pg_temp.act_as(person text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', person, 'role', 'authenticated')::text, true);
$$;
create function pg_temp.stock(t text) returns int language sql as $$ select stock from public.reminders where title = t $$;

set local role authenticated;
select pg_temp.act_as('11111111-1111-1111-1111-111111111111');

insert into public.reminders (id, household_id, title, category, important, due_date, due_time, dose, dose_times, stock, repeat_kind, repeat_every, repeat_unit, repeat_until)
values ('cccccccc-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000000', 'Amlodipine', 'medicine', true,
        '2026-12-05', '08:00', '1 tablet', '{08:00,20:00}', 20, 'fixed', 1, 'day', '2026-12-14');
insert into public.reminders (household_id, title, category, important, due_date, stock)
values ('aaaaaaaa-0000-0000-0000-000000000000', 'Cough syrup', 'medicine', true, '2026-12-05', 3);

select ok((select stock_set_at is not null from public.reminders where title = 'Amlodipine'), 'Typing in Stock notes when it was refilled');

select public.resolve_occurrences('cccccccc-0000-0000-0000-000000000001', '2026-12-05',
  '[{"due_date": "2026-12-05", "due_time": "08:00", "outcome": "done"}]', '2026-12-05');
select is(pg_temp.stock('Amlodipine'), 19, 'A dose marked Done counts one down');

select public.resolve_occurrences('cccccccc-0000-0000-0000-000000000001', '2026-12-05',
  '[{"due_date": "2026-12-05", "due_time": "20:00", "outcome": "skipped"}, {"due_date": "2026-12-04", "due_time": "08:00", "outcome": "missed"}]', '2026-12-06');
select is(pg_temp.stock('Amlodipine'), 19, 'Skipped and Missed doses don''t count');

select public.undo_occurrence((select id from public.reminder_history where outcome = 'done'));
select is(pg_temp.stock('Amlodipine'), 20, 'Undoing a Done puts the dose back');

update public.reminders set done_at = now() where title = 'Cough syrup';
select is(pg_temp.stock('Cough syrup'), 2, 'A one-off medicine counts its own Done');
update public.reminders set done_at = null where title = 'Cough syrup';
select is(pg_temp.stock('Cough syrup'), 3, 'and gives it back when undone');

reset role;
update public.reminders set stock_set_at = '2000-01-01' where title = 'Amlodipine';
set local role authenticated;
select public.resolve_occurrences('cccccccc-0000-0000-0000-000000000001', '2026-12-05',
  '[{"due_date": "2026-12-05", "due_time": "08:00", "outcome": "done"}]', '2026-12-05');
select is((select stock_set_at from public.reminders where title = 'Amlodipine'), '2000-01-01'::timestamptz, 'Counting down isn''t a refill');

select * from finish();
rollback;
