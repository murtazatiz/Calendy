-- AI reads more kinds of Document (issue #22): amounts, service receipts recorded on the day of
-- the service, and Approve saving everything (or nothing) in one step.
begin;
create extension if not exists pgtap with schema extensions;
select plan(16);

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

-- Four uploaded files, each read by the server into a Suggestion waiting for Asha.
insert into public.documents (id, household_id, created_by, file_path, file_name, mime_type, size_bytes)
select ('f0000000-0000-0000-0000-00000000000' || n)::uuid, 'aaaaaaaa-0000-0000-0000-000000000000', '11111111-1111-1111-1111-111111111111',
       'aaaaaaaa-0000-0000-0000-000000000000/f' || n || '/file.jpg', 'file' || n || '.jpg', 'image/jpeg', 1000
from generate_series(1, 5) n;
insert into public.suggestions (id, household_id, created_by, document_id, status, proposal)
select ('5a000000-0000-0000-0000-00000000000' || n)::uuid, 'aaaaaaaa-0000-0000-0000-000000000000', '11111111-1111-1111-1111-111111111111',
       ('f0000000-0000-0000-0000-00000000000' || n)::uuid, 'ready', '{}'::jsonb
from generate_series(1, 5) n;

create function pg_temp.act_as(person text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', person, 'role', 'authenticated')::text, true);
$$;

set local role authenticated;
select pg_temp.act_as('11111111-1111-1111-1111-111111111111');

-- 1. A purchase bill: a new Item, its warranty and its servicing.
select lives_ok(
  $$ select public.save_suggestion(
       '5a000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000000',
       '{"name": "LG split AC", "kind": "appliance", "brand": "LG", "model": "RS-Q19YNZE", "purchase_date": "2026-03-14", "warranty_until": "2027-03-13", "is_private": false}',
       '[{"role": "warranty", "serviced_on": null, "value": {"title": "LG split AC warranty ends", "category": "warranty", "important": true, "due_date": "2027-03-13", "assignee_id": "11111111-1111-1111-1111-111111111111", "is_private": false}},
         {"role": "service", "serviced_on": null, "value": {"title": "AC service", "category": "servicing", "important": false, "due_date": "2027-03-14", "repeat_kind": "rolling", "repeat_every": 6, "repeat_unit": "month", "assignee_id": "11111111-1111-1111-1111-111111111111", "is_private": false}}]'
     ) $$,
  'Approving a purchase bill saves the Item and its Reminders in one step'
);
select is(
  (select count(*) from public.reminders r join public.items i on i.id = r.item_id where i.name = 'LG split AC')::int, 2,
  'Both Reminders belong to the new Item'
);
select is(
  (select i.name from public.documents d join public.items i on i.id = d.item_id where d.id = 'f0000000-0000-0000-0000-000000000001'), 'LG split AC',
  'The bill is filed with the Item'
);

-- 2. A warranty card for the same AC: the Item's warranty moves; no second warranty Reminder.
select lives_ok(
  $$ select public.save_suggestion(
       '5a000000-0000-0000-0000-000000000002', 'aaaaaaaa-0000-0000-0000-000000000000',
       jsonb_build_object('id', (select id from public.items where name = 'LG split AC'), 'warranty_until', '2028-03-13'),
       '[{"role": "warranty", "serviced_on": null, "value": {"title": "LG split AC warranty ends", "category": "warranty", "important": true, "due_date": "2028-03-13", "assignee_id": "11111111-1111-1111-1111-111111111111", "is_private": false}}]'
     ) $$,
  'A warranty card is saved on the right Item'
);
select results_eq(
  $$ select r.due_date from public.reminders r join public.items i on i.id = r.item_id where i.name = 'LG split AC' and r.category = 'warranty' $$,
  $$ values ('2028-03-13'::date) $$,
  'The Item keeps one warranty Reminder, now ending when the card says'
);
select is((select warranty_until from public.items where name = 'LG split AC'), '2028-03-13'::date, 'The Item''s warranty date moves too');

-- 3. A service receipt: Done on the day of the service, next service from the receipt.
select lives_ok(
  $$ select public.save_suggestion(
       '5a000000-0000-0000-0000-000000000003', 'aaaaaaaa-0000-0000-0000-000000000000',
       jsonb_build_object('id', (select id from public.items where name = 'LG split AC')),
       '[{"role": "service", "serviced_on": "2026-11-25", "value": {"title": "AC service", "category": "servicing", "important": false, "due_date": "2027-05-25", "repeat_kind": "rolling", "repeat_every": 6, "repeat_unit": "month", "assignee_id": "11111111-1111-1111-1111-111111111111", "is_private": false}}]'
     ) $$,
  'A service receipt is saved'
);
select results_eq(
  $$ select r.due_date from public.reminders r join public.items i on i.id = r.item_id where i.name = 'LG split AC' and r.category = 'servicing' $$,
  $$ values ('2027-05-25'::date) $$,
  'The Item''s one servicing Reminder moves on to the next service'
);
select results_eq(
  $$ select h.outcome, (h.at at time zone 'Asia/Kolkata')::date from public.reminder_history h join public.reminders r on r.id = h.reminder_id where r.category = 'servicing' $$,
  $$ values ('done'::text, '2026-11-25'::date) $$,
  'Its history says Done on the day of the service'
);

-- 4. An electricity bill: a Bill Reminder with the amount, and the bill filed with it.
select lives_ok(
  $$ select public.save_suggestion(
       '5a000000-0000-0000-0000-000000000004', 'aaaaaaaa-0000-0000-0000-000000000000', null,
       '[{"role": "bill", "serviced_on": null, "value": {"title": "Pay Adani electricity bill", "category": "bill", "important": true, "due_date": "2026-12-15", "amount": 2340, "currency": "INR", "assignee_id": "11111111-1111-1111-1111-111111111111", "is_private": false}}]'
     ) $$,
  'An electricity bill is saved'
);
select results_eq(
  $$ select r.amount, r.currency, d.id from public.reminders r join public.documents d on d.reminder_id = r.id where r.title = 'Pay Adani electricity bill' $$,
  $$ values (2340.00::numeric, 'INR'::text, 'f0000000-0000-0000-0000-000000000004'::uuid) $$,
  'It keeps its amount in rupees, with the bill filed on it'
);
select throws_ok(
  $$ update public.reminders set amount = 100, currency = null where title = 'Pay Adani electricity bill' $$,
  '23514', null,
  'An amount always has a currency'
);

-- Nothing is kept when any part fails: here, an Item in another Household.
select pg_temp.act_as('44444444-4444-4444-4444-444444444444');
insert into public.items (id, household_id, name, kind) values ('eeeeeeee-0000-0000-0000-0000000000d1', 'dddddddd-0000-0000-0000-000000000000', 'Dev''s fridge', 'appliance');
select pg_temp.act_as('11111111-1111-1111-1111-111111111111');
select throws_ok(
  $$ select public.save_suggestion(
       '5a000000-0000-0000-0000-000000000005', 'aaaaaaaa-0000-0000-0000-000000000000',
       '{"id": "eeeeeeee-0000-0000-0000-0000000000d1", "warranty_until": "2030-01-01"}', '[]'
     ) $$,
  '42501', null,
  'A Suggestion can''t be saved onto an Item in someone else''s Household'
);

select pg_temp.act_as('22222222-2222-2222-2222-222222222222');
select throws_ok(
  $$ select public.save_suggestion(
       '5a000000-0000-0000-0000-000000000005', 'aaaaaaaa-0000-0000-0000-000000000000', null,
       '[{"role": "bill", "serviced_on": null, "value": {"title": "Sneaky bill", "category": "bill", "important": true, "due_date": "2026-12-15", "assignee_id": "22222222-2222-2222-2222-222222222222", "is_private": false}}]'
     ) $$,
  '42501', null,
  'Nobody can approve someone else''s Suggestion'
);
select is((select count(*) from public.reminders where title = 'Sneaky bill')::int, 0, '...and nothing from that attempt is kept');

select throws_ok(
  $$ insert into public.reminder_history (reminder_id, due_date, outcome, at)
     select id, due_date, 'done', now() + interval '1 week' from public.reminders where category = 'servicing' $$,
  '42501', null,
  'History can''t say something was done in the future'
);

select * from finish();
rollback;
