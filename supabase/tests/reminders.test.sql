-- Reminders: who can see, add and change them, and how Done is recorded (issues #6 and #7).
begin;
create extension if not exists pgtap with schema extensions;
select plan(22);

insert into auth.users (id, email)
values
  ('11111111-1111-1111-1111-111111111111', 'asha@example.com'),
  ('22222222-2222-2222-2222-222222222222', 'ravi@example.com'),
  ('33333333-3333-3333-3333-333333333333', 'meera@example.com'),
  ('44444444-4444-4444-4444-444444444444', 'dev@example.com');

insert into public.profiles (id, name, username, colour)
values
  ('11111111-1111-1111-1111-111111111111', 'Asha', 'asha', 'teal'),
  ('22222222-2222-2222-2222-222222222222', 'Ravi', 'ravi', 'leaf'),
  ('33333333-3333-3333-3333-333333333333', 'Meera', 'meera', 'rose'),
  ('44444444-4444-4444-4444-444444444444', 'Dev', 'dev', 'cocoa');

-- Home: Asha (creator), Ravi and Meera. Dev's place: Dev alone.
insert into public.households (id, name, created_by)
values
  ('aaaaaaaa-0000-0000-0000-000000000000', 'Home', '11111111-1111-1111-1111-111111111111'),
  ('dddddddd-0000-0000-0000-000000000000', 'Dev''s place', '44444444-4444-4444-4444-444444444444');
insert into public.household_members (household_id, person_id)
values
  ('aaaaaaaa-0000-0000-0000-000000000000', '11111111-1111-1111-1111-111111111111'),
  ('aaaaaaaa-0000-0000-0000-000000000000', '22222222-2222-2222-2222-222222222222'),
  ('aaaaaaaa-0000-0000-0000-000000000000', '33333333-3333-3333-3333-333333333333'),
  ('dddddddd-0000-0000-0000-000000000000', '44444444-4444-4444-4444-444444444444');

create function pg_temp.act_as(person text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', person, 'role', 'authenticated')::text, true);
$$;

set local role authenticated;
select pg_temp.act_as('11111111-1111-1111-1111-111111111111');

select lives_ok(
  $$ insert into public.reminders (household_id, title, category, important, due_date)
     values ('aaaaaaaa-0000-0000-0000-000000000000', 'Electricity bill', 'bill', true, '2026-12-05') $$,
  'A Member can add a Reminder to their Household'
);
select results_eq(
  $$ select created_by, assignee_id, is_private from public.reminders where title = 'Electricity bill' $$,
  $$ values ('11111111-1111-1111-1111-111111111111'::uuid, '11111111-1111-1111-1111-111111111111'::uuid, false) $$,
  'It is Shared and for its creator unless they choose otherwise'
);
select lives_ok(
  $$ insert into public.reminders (household_id, title, category, important, is_private)
     values ('aaaaaaaa-0000-0000-0000-000000000000', 'Surprise for Ravi', 'todo', false, true) $$,
  'A Member can add a Private Reminder'
);
select lives_ok(
  $$ insert into public.reminders (household_id, title, category, important, is_private, assignee_id, due_date, due_time)
     values ('aaaaaaaa-0000-0000-0000-000000000000', 'Ravi''s eye drops', 'medicine', true, true,
             '22222222-2222-2222-2222-222222222222', '2026-12-01', '08:00') $$,
  'A Private Reminder can be assigned to a fellow Member'
);
select throws_ok(
  $$ insert into public.reminders (household_id, title, category, important)
     values ('dddddddd-0000-0000-0000-000000000000', 'Not mine', 'todo', false) $$,
  '42501', null,
  'Nobody can add a Reminder to a Household they are not in'
);
select throws_ok(
  $$ insert into public.reminders (household_id, title, category, important, assignee_id)
     values ('aaaaaaaa-0000-0000-0000-000000000000', 'For Dev', 'todo', false, '44444444-4444-4444-4444-444444444444') $$,
  '42501', null,
  'A Reminder can only be assigned to a Member of its Household'
);
select throws_ok(
  $$ insert into public.reminders (household_id, title, category, important, created_by)
     values ('aaaaaaaa-0000-0000-0000-000000000000', 'In Ravi''s name', 'todo', false, '22222222-2222-2222-2222-222222222222') $$,
  '42501', null,
  'Nobody can add a Reminder in someone else''s name'
);
select throws_ok(
  $$ insert into public.reminders (household_id, title, category, important, due_time)
     values ('aaaaaaaa-0000-0000-0000-000000000000', 'Time but no day', 'todo', false, '09:00') $$,
  '23514', null,
  'A time needs a date'
);
select throws_ok(
  $$ insert into public.reminders (household_id, title, category, important)
     values ('aaaaaaaa-0000-0000-0000-000000000000', 'Odd one', 'party', false) $$,
  '23514', null,
  'Only the built-in Categories are accepted'
);

-- Ravi: sees Shared things and what is assigned to him, not Asha's Private surprise.
select pg_temp.act_as('22222222-2222-2222-2222-222222222222');
select results_eq(
  $$ select title from public.reminders order by title $$,
  $$ values ('Electricity bill'), ('Ravi''s eye drops') $$,
  'A Member sees Shared Reminders and Private ones assigned to them'
);

-- Meera: Shared only.
select pg_temp.act_as('33333333-3333-3333-3333-333333333333');
select results_eq(
  $$ select title from public.reminders $$,
  $$ values ('Electricity bill') $$,
  'Other Members see only the Shared ones'
);

-- Dev: nothing from Home.
select pg_temp.act_as('44444444-4444-4444-4444-444444444444');
select is_empty($$ select 1 from public.reminders $$, 'A non-Member sees none of a Household''s Reminders');
with changed as (
  update public.reminders set title = 'Hacked' returning 1
) select is(count(*)::int, 0, 'A non-Member cannot change them') from changed;
with removed as (
  delete from public.reminders returning 1
) select is(count(*)::int, 0, 'A non-Member cannot delete them') from removed;

-- Ravi marks the bill Done; the database records who and when.
select pg_temp.act_as('22222222-2222-2222-2222-222222222222');
update public.reminders set done_at = '2000-01-01' where title = 'Electricity bill';
select results_eq(
  $$ select done_by, done_at > now() - interval '1 minute' from public.reminders where title = 'Electricity bill' $$,
  $$ values ('22222222-2222-2222-2222-222222222222'::uuid, true) $$,
  'Done records who did it and when (the database''s clock, not the device''s)'
);
update public.reminders set done_at = null where title = 'Electricity bill';
select results_eq(
  $$ select done_by from public.reminders where title = 'Electricity bill' $$,
  $$ values (null::uuid) $$,
  'Undoing Done clears who did it'
);
select lives_ok(
  $$ update public.reminders set title = 'Electricity bill (BESCOM)', important = false where title = 'Electricity bill' $$,
  'Any Member can edit a Shared Reminder'
);
select throws_ok(
  $$ update public.reminders set is_private = true where title like 'Electricity bill%' $$,
  '42501', null,
  'Only its creator can make a Reminder Private'
);
select throws_ok(
  $$ update public.reminders set created_by = '22222222-2222-2222-2222-222222222222' where title like 'Electricity bill%' $$,
  '42501', null,
  'Who created a Reminder cannot be changed'
);
select throws_ok(
  $$ update public.reminders set assignee_id = '44444444-4444-4444-4444-444444444444' where title like 'Electricity bill%' $$,
  '42501', null,
  'A Reminder cannot be handed to someone outside the Household'
);

-- Asha can still make her own Reminder Private.
select pg_temp.act_as('11111111-1111-1111-1111-111111111111');
select lives_ok(
  $$ update public.reminders set is_private = true where title like 'Electricity bill%' $$,
  'Its creator can make a Reminder Private'
);

-- Signed-out visitors get nothing.
reset role;
set local role anon;
select throws_ok($$ select 1 from public.reminders $$, '42501', null, 'Signed-out visitors cannot read Reminders');

select * from finish();
rollback;
