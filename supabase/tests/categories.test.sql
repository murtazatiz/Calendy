-- A Household's own Categories and changing one Reminder's rules (issue #26).
begin;
create extension if not exists pgtap with schema extensions;
select plan(15);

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
values
  ('aaaaaaaa-0000-0000-0000-000000000000', 'Home', '11111111-1111-1111-1111-111111111111'),
  ('dddddddd-0000-0000-0000-000000000000', 'Dev''s place', '44444444-4444-4444-4444-444444444444');
insert into public.household_members (household_id, person_id)
values
  ('aaaaaaaa-0000-0000-0000-000000000000', '11111111-1111-1111-1111-111111111111'),
  ('aaaaaaaa-0000-0000-0000-000000000000', '22222222-2222-2222-2222-222222222222'),
  ('dddddddd-0000-0000-0000-000000000000', '44444444-4444-4444-4444-444444444444');

create function pg_temp.act_as(person text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', person, 'role', 'authenticated')::text, true);
$$;

set local role authenticated;
select pg_temp.act_as('11111111-1111-1111-1111-111111111111');

select lives_ok(
  $$ insert into public.categories (id, household_id, name, important, when_not_done, alert_offsets)
     values ('ca000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000000', 'School', true, 'overdue', '[{"kind": "days", "days": 7}]') $$,
  'A Member adds a Category to her Household'
);
select throws_ok(
  $$ insert into public.categories (household_id, name, when_not_done) values ('aaaaaaaa-0000-0000-0000-000000000000', ' school ', 'carry') $$,
  '23505', null,
  'A Household has one Category of each name'
);
insert into public.categories (id, household_id, name, when_not_done) values ('ca000000-0000-0000-0000-000000000002', 'aaaaaaaa-0000-0000-0000-000000000000', 'Car', 'carry');

-- Reminders in it, and one in the built-in Bill that changes its own rules.
insert into public.reminders (id, household_id, title, category, important, due_date, custom_category_id)
values ('a0000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000000', 'Diya''s school fees', 'todo', true, '2026-12-10', 'ca000000-0000-0000-0000-000000000001');
insert into public.reminders (id, household_id, title, category, important, due_date, when_not_done, alert_offsets)
values ('a0000000-0000-0000-0000-000000000002', 'aaaaaaaa-0000-0000-0000-000000000000', 'Rent', 'bill', true, '2026-12-05', 'pass', '[]');

select results_eq(
  $$ select title, category_name, rule_when_not_done, rule_alerts from public.reminders_with_rules order by title $$,
  $$ values ('Diya''s school fees'::text, 'School'::text, 'overdue'::text, '[{"days": 7, "kind": "days"}]'::jsonb), ('Rent', null, 'pass', '[]'::jsonb) $$,
  'Each Reminder''s rules in force: its Category''s, or its own change'
);

select pg_temp.act_as('22222222-2222-2222-2222-222222222222');
select is((select count(*) from public.categories)::int, 2, 'Every Member of the Household sees its Categories');
select lives_ok(
  $$ update public.categories set when_not_done = 'carry', alert_offsets = '[{"kind": "days", "days": 1}]' where name = 'School' $$,
  'Any Member can change one'
);
insert into public.reminders (household_id, title, category, important, due_date, custom_category_id, is_private)
values ('aaaaaaaa-0000-0000-0000-000000000000', 'Ravi''s secret', 'todo', false, '2026-12-11', 'ca000000-0000-0000-0000-000000000001', true);

select pg_temp.act_as('11111111-1111-1111-1111-111111111111');
select results_eq(
  $$ select rule_when_not_done, rule_alerts from public.reminders_with_rules where title = 'Diya''s school fees' $$,
  $$ values ('carry'::text, '[{"days": 1, "kind": "days"}]'::jsonb) $$,
  'A change to the Category reaches its Reminders; her own changes stay hers'
);
select is((select rule_when_not_done from public.reminders_with_rules where title = 'Rent'), 'pass', '...and Rent keeps its own change');

select throws_ok(
  $$ insert into public.reminders (household_id, title, category, important, due_date, dose_times, repeat_kind, repeat_every, repeat_unit, when_not_done)
     values ('aaaaaaaa-0000-0000-0000-000000000000', 'BP tablet', 'medicine', true, '2026-12-01', '{09:00}', 'fixed', 1, 'day', 'carry') $$,
  '23514', null,
  'A medicine can''t change its safety rules'
);

select pg_temp.act_as('44444444-4444-4444-4444-444444444444');
select is((select count(*) from public.categories)::int, 0, 'Someone outside the Household doesn''t see its Categories');
select throws_ok(
  $$ insert into public.reminders (household_id, title, category, important, custom_category_id)
     values ('dddddddd-0000-0000-0000-000000000000', 'Borrowed Category', 'todo', false, 'ca000000-0000-0000-0000-000000000001') $$,
  '23514', null,
  'A Reminder can''t use another Household''s Category'
);
select throws_ok(
  $$ select public.remove_category('ca000000-0000-0000-0000-000000000001', 'todo') $$,
  '42501', null,
  '...nor remove it'
);

-- Removing a Category in use: how many, then where they go (Ravi's Private one too).
select pg_temp.act_as('11111111-1111-1111-1111-111111111111');
select is(public.category_uses('ca000000-0000-0000-0000-000000000001'), 2, 'She''s told how many Reminders use it, Private ones included');
select is(public.remove_category('ca000000-0000-0000-0000-000000000001', 'bill'), 2, 'Removing it moves its Reminders to the Category she picks');
select is((select count(*) from public.categories where name = 'School')::int, 0, '...and the Category is gone');
reset role;
select results_eq(
  $$ select title, category, custom_category_id from public.reminders where title in ('Diya''s school fees', 'Ravi''s secret') order by title $$,
  $$ values ('Diya''s school fees'::text, 'bill'::text, null::uuid), ('Ravi''s secret', 'bill', null) $$,
  'Every Reminder that used it is now a Bill'
);

select * from finish();
rollback;
