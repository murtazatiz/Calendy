-- AI reads prescriptions (issue #23): approved medicines become medicine Reminders for the chosen
-- Assignee, with their dose, times, Course and first dose, and the prescription filed with them.
begin;
create extension if not exists pgtap with schema extensions;
select plan(6);

insert into auth.users (id, email)
values
  ('11111111-1111-1111-1111-111111111111', 'asha@example.com'),
  ('22222222-2222-2222-2222-222222222222', 'ramesh@example.com'),
  ('44444444-4444-4444-4444-444444444444', 'dev@example.com');
insert into public.profiles (id, name, username, colour)
values
  ('11111111-1111-1111-1111-111111111111', 'Asha', 'asha', 'teal'),
  ('22222222-2222-2222-2222-222222222222', 'Ramesh', 'ramesh', 'leaf'),
  ('44444444-4444-4444-4444-444444444444', 'Dev', 'dev', 'cocoa');
insert into public.households (id, name, created_by)
values ('aaaaaaaa-0000-0000-0000-000000000000', 'Home', '11111111-1111-1111-1111-111111111111');
insert into public.household_members (household_id, person_id)
values
  ('aaaaaaaa-0000-0000-0000-000000000000', '11111111-1111-1111-1111-111111111111'),
  ('aaaaaaaa-0000-0000-0000-000000000000', '22222222-2222-2222-2222-222222222222');
insert into public.documents (id, household_id, created_by, file_path, file_name, mime_type, size_bytes)
values
  ('f0000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000000', '11111111-1111-1111-1111-111111111111',
   'aaaaaaaa-0000-0000-0000-000000000000/f1/rx.jpg', 'rx.jpg', 'image/jpeg', 1000),
  ('f0000000-0000-0000-0000-000000000002', 'aaaaaaaa-0000-0000-0000-000000000000', '11111111-1111-1111-1111-111111111111',
   'aaaaaaaa-0000-0000-0000-000000000000/f2/rx2.jpg', 'rx2.jpg', 'image/jpeg', 1000);
insert into public.suggestions (id, household_id, created_by, document_id, status, proposal)
values
  ('5a000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000000', '11111111-1111-1111-1111-111111111111', 'f0000000-0000-0000-0000-000000000001', 'ready', '{}'),
  ('5a000000-0000-0000-0000-000000000002', 'aaaaaaaa-0000-0000-0000-000000000000', '11111111-1111-1111-1111-111111111111', 'f0000000-0000-0000-0000-000000000002', 'ready', '{}');

create function pg_temp.act_as(person text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', person, 'role', 'authenticated')::text, true);
$$;

set local role authenticated;
select pg_temp.act_as('11111111-1111-1111-1111-111111111111');

select lives_ok(
  $$ select public.save_suggestion(
       '5a000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000000', null,
       '[{"role": "medicine", "serviced_on": null, "value": {"title": "Augmentin 625 mg", "category": "medicine", "important": true, "due_date": "2026-11-30", "due_time": "09:00",
          "repeat_kind": "fixed", "repeat_every": 1, "repeat_unit": "day", "dose": "1 tablet", "dose_times": ["21:00", "09:00"], "stock": null, "repeat_until": "2026-12-04",
          "first_dose_after": "10:15", "notes": "After food.", "assignee_id": "22222222-2222-2222-2222-222222222222", "is_private": false, "amount": null, "currency": null}},
         {"role": "medicine", "serviced_on": null, "value": {"title": "Montair LC", "category": "medicine", "important": true, "due_date": "2026-11-30", "due_time": "21:00",
          "repeat_kind": "fixed", "repeat_every": 1, "repeat_unit": "day", "dose": "1 tablet", "dose_times": ["21:00"], "repeat_until": "2026-12-13",
          "assignee_id": "22222222-2222-2222-2222-222222222222", "is_private": false}}]'
     ) $$,
  'Approving a prescription saves its medicines in one step'
);
select results_eq(
  $$ select title, assignee_id, dose, dose_times, repeat_until, first_dose_after, notes from public.reminders where category = 'medicine' order by title $$,
  $$ values
       ('Augmentin 625 mg'::text, '22222222-2222-2222-2222-222222222222'::uuid, '1 tablet'::text, array['09:00', '21:00']::time[], '2026-12-04'::date, '10:15'::time, 'After food.'::text),
       ('Montair LC'::text, '22222222-2222-2222-2222-222222222222'::uuid, '1 tablet'::text, array['21:00']::time[], '2026-12-13'::date, null::time, null::text) $$,
  'Each medicine has its Assignee, dose, times in order, Course and first dose'
);
select is(
  (select r.title from public.documents d join public.reminders r on r.id = d.reminder_id where d.id = 'f0000000-0000-0000-0000-000000000001'),
  'Augmentin 625 mg',
  'The prescription is filed with the first medicine'
);

select pg_temp.act_as('22222222-2222-2222-2222-222222222222');
select is((select count(*) from public.reminders where category = 'medicine')::int, 2, 'Ramesh sees the medicines he takes');

-- A medicine can only be for a Member of the Household; a failure keeps nothing.
select pg_temp.act_as('11111111-1111-1111-1111-111111111111');
select throws_ok(
  $$ select public.save_suggestion(
       '5a000000-0000-0000-0000-000000000002', 'aaaaaaaa-0000-0000-0000-000000000000', null,
       '[{"role": "medicine", "serviced_on": null, "value": {"title": "Calpol 500", "category": "medicine", "important": true, "due_date": "2026-11-30", "due_time": "09:00",
          "repeat_kind": "fixed", "repeat_every": 1, "repeat_unit": "day", "dose": "1 tablet", "dose_times": ["09:00"], "assignee_id": "11111111-1111-1111-1111-111111111111", "is_private": false}},
         {"role": "medicine", "serviced_on": null, "value": {"title": "Not for outsiders", "category": "medicine", "important": true, "due_date": "2026-11-30", "due_time": "09:00",
          "repeat_kind": "fixed", "repeat_every": 1, "repeat_unit": "day", "dose": "1 tablet", "dose_times": ["09:00"], "assignee_id": "44444444-4444-4444-4444-444444444444", "is_private": false}}]'
     ) $$,
  '42501', null,
  'A medicine can''t be for someone outside the Household'
);
select is((select count(*) from public.reminders where title = 'Calpol 500')::int, 0, '...and nothing from that attempt is kept');

select * from finish();
rollback;
