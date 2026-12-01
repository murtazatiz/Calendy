-- AI Suggestions (issue #21): files waiting to be read stay private to whoever added them,
-- only the server writes what the AI found, and Approve files the Document.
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
  $$ insert into public.documents (id, household_id, file_path, file_name, mime_type, size_bytes)
     values ('f0000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000000',
             'aaaaaaaa-0000-0000-0000-000000000000/f0000000-0000-0000-0000-000000000001/bill.jpg', 'bill.jpg', 'image/jpeg', 1000) $$,
  'A Member can add a file that isn''t filed anywhere yet'
);
insert into public.documents (id, household_id, file_path, file_name, mime_type, size_bytes)
values ('f0000000-0000-0000-0000-000000000002', 'aaaaaaaa-0000-0000-0000-000000000000',
        'aaaaaaaa-0000-0000-0000-000000000000/f0000000-0000-0000-0000-000000000002/receipt.pdf', 'receipt.pdf', 'application/pdf', 2000);

select lives_ok(
  $$ insert into public.suggestions (id, household_id, document_id)
     values ('5a000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000000', 'f0000000-0000-0000-0000-000000000001') $$,
  'She can ask AI to read it'
);
insert into public.suggestions (id, household_id, document_id)
values ('5a000000-0000-0000-0000-000000000002', 'aaaaaaaa-0000-0000-0000-000000000000', 'f0000000-0000-0000-0000-000000000002');

select throws_ok(
  $$ insert into public.suggestions (household_id, status, proposal)
     values ('aaaaaaaa-0000-0000-0000-000000000000', 'ready', '{"lines": []}') $$,
  '42501', null,
  'Nobody can write what the AI found themselves'
);

select throws_ok(
  $$ update public.suggestions set status = 'ready' where id = '5a000000-0000-0000-0000-000000000001' $$,
  '42501', null,
  'Nobody can edit a Suggestion directly'
);

select pg_temp.act_as('22222222-2222-2222-2222-222222222222');

select is(
  (select count(*) from public.documents where id = 'f0000000-0000-0000-0000-000000000001')::int, 0,
  'Another Member doesn''t see a file waiting to be read'
);
select is(
  (select count(*) from public.suggestions)::int, 0,
  'Another Member doesn''t see someone else''s To review'
);
select throws_ok(
  $$ insert into public.suggestions (household_id, document_id)
     values ('aaaaaaaa-0000-0000-0000-000000000000', 'f0000000-0000-0000-0000-000000000001') $$,
  '42501', null,
  'Nobody can ask AI to read someone else''s file'
);
select lives_ok(
  $$ delete from public.suggestions where id = '5a000000-0000-0000-0000-000000000002' $$,
  'Dismissing someone else''s Suggestion runs'
);
insert into public.items (id, household_id, name, kind, is_private)
values ('eeeeeeee-0000-0000-0000-0000000000a2', 'aaaaaaaa-0000-0000-0000-000000000000', 'Ravi''s passport', 'id_document', true);

select pg_temp.act_as('44444444-4444-4444-4444-444444444444');
select throws_ok(
  $$ insert into public.suggestions (household_id) values ('aaaaaaaa-0000-0000-0000-000000000000') $$,
  '42501', null,
  'Someone outside the Household can''t add a Suggestion to it'
);

select pg_temp.act_as('11111111-1111-1111-1111-111111111111');
select is(
  (select count(*) from public.suggestions)::int, 2,
  '...but it doesn''t: only whoever added a Suggestion can dismiss it'
);

-- Approving: the server reads, Asha saves the Item, then the file is filed with it.
reset role;
update public.suggestions set status = 'ready', proposal = '{"lines": []}' where id = '5a000000-0000-0000-0000-000000000001';
set local role authenticated;
select pg_temp.act_as('11111111-1111-1111-1111-111111111111');
insert into public.items (id, household_id, name, kind)
values ('eeeeeeee-0000-0000-0000-0000000000a1', 'aaaaaaaa-0000-0000-0000-000000000000', 'LG split AC', 'appliance');

select throws_ok(
  $$ select public.approve_suggestion('5a000000-0000-0000-0000-000000000001', 'eeeeeeee-0000-0000-0000-0000000000a2') $$,
  '42501', null,
  'A Suggestion is only filed with something its owner can see (not another Member''s Private Item)'
);
select lives_ok(
  $$ select public.approve_suggestion('5a000000-0000-0000-0000-000000000001', 'eeeeeeee-0000-0000-0000-0000000000a1') $$,
  'Approving files the Document with the new Item'
);
select throws_ok(
  $$ select public.approve_suggestion('5a000000-0000-0000-0000-000000000001', 'eeeeeeee-0000-0000-0000-0000000000a1') $$,
  '42501', null,
  'A Suggestion is approved only once'
);

select pg_temp.act_as('22222222-2222-2222-2222-222222222222');
select is(
  (select item_id from public.documents where id = 'f0000000-0000-0000-0000-000000000001'),
  'eeeeeeee-0000-0000-0000-0000000000a1'::uuid,
  'Once filed, the bill is visible with the Shared Item'
);

select * from finish();
rollback;
