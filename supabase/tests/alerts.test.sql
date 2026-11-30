-- Alerts (issue #13): browsers, snoozes and the sent-Alert log stay private.
begin;
create extension if not exists pgtap with schema extensions;
select plan(9);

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
insert into public.reminders (id, household_id, created_by, assignee_id, title, category, important, due_date)
values ('bbbbbbbb-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000000',
        '11111111-1111-1111-1111-111111111111', '11111111-1111-1111-1111-111111111111', 'Rent', 'bill', true, '2026-12-05');
insert into public.alert_log (key, reminder_id, person_id, fire_at)
values ('rent-alert', 'bbbbbbbb-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', now());

create function pg_temp.act_as(person text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', person, 'role', 'authenticated')::text, true);
$$;

set local role authenticated;
select pg_temp.act_as('11111111-1111-1111-1111-111111111111');
select lives_ok(
  $$ select public.save_push_subscription('https://push.example/abc', 'key', 'secret', 'Chrome') $$,
  'A person can turn on Alerts in a browser'
);
select is((select count(*)::int from public.push_subscriptions), 1, 'and sees it');
select throws_ok($$ select 1 from public.alert_log $$, '42501', null, 'Nobody but the server reads the Alert log');
select lives_ok(
  $$ insert into public.alert_snoozes (reminder_id, occurrence, until)
     values ('bbbbbbbb-0000-0000-0000-000000000001', '2026-12-05', now() + interval '15 minutes') $$,
  'A person can snooze a Reminder they can see'
);

-- Ravi signs in on the same browser: it now brings his Alerts, not Asha's.
select pg_temp.act_as('22222222-2222-2222-2222-222222222222');
select is_empty($$ select 1 from public.push_subscriptions $$, 'Nobody sees anyone else''s browsers');
select is_empty($$ select 1 from public.alert_snoozes $$, 'or their snoozes');
select lives_ok($$ select public.save_push_subscription('https://push.example/abc', 'key2', 'secret2', 'Chrome') $$, 'A browser follows whoever turned Alerts on last');
select pg_temp.act_as('11111111-1111-1111-1111-111111111111');
select is_empty($$ select 1 from public.push_subscriptions $$, 'so it no longer sends Asha''s');

select pg_temp.act_as('44444444-4444-4444-4444-444444444444');
select throws_ok(
  $$ insert into public.alert_snoozes (reminder_id, occurrence, until)
     values ('bbbbbbbb-0000-0000-0000-000000000001', '2026-12-05', now()) $$,
  '42501', null,
  'Nobody can snooze a Reminder they cannot see'
);

select * from finish();
rollback;
