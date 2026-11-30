-- Items and Documents (issue #18): who sees what, including the files themselves.
begin;
create extension if not exists pgtap with schema extensions;
select plan(12);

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
  $$ insert into public.items (id, household_id, name, kind, brand, warranty_until)
     values ('eeeeeeee-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000000', 'Bedroom AC', 'appliance', 'Daikin', '2027-03-10') $$,
  'A Member can add an Item'
);
insert into public.items (id, household_id, name, kind, is_private)
values ('eeeeeeee-0000-0000-0000-000000000002', 'aaaaaaaa-0000-0000-0000-000000000000', 'Asha''s passport', 'id_document', true);

select lives_ok(
  $$ insert into public.documents (id, household_id, item_id, file_path, file_name, mime_type, size_bytes)
     values ('ffffffff-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000000', 'eeeeeeee-0000-0000-0000-000000000001',
             'aaaaaaaa-0000-0000-0000-000000000000/ffffffff-0000-0000-0000-000000000001/bill.jpg', 'bill.jpg', 'image/jpeg', 1200) $$,
  'A Member can attach a Document to an Item'
);
insert into public.documents (id, household_id, item_id, file_path, file_name, mime_type, size_bytes)
values ('ffffffff-0000-0000-0000-000000000002', 'aaaaaaaa-0000-0000-0000-000000000000', 'eeeeeeee-0000-0000-0000-000000000002',
        'aaaaaaaa-0000-0000-0000-000000000000/ffffffff-0000-0000-0000-000000000002/passport.pdf', 'passport.pdf', 'application/pdf', 5000);

select lives_ok(
  $$ insert into storage.objects (bucket_id, name, owner_id)
     values ('documents', 'aaaaaaaa-0000-0000-0000-000000000000/ffffffff-0000-0000-0000-000000000001/bill.jpg', '11111111-1111-1111-1111-111111111111') $$,
  'The file can be uploaded for that Document'
);
select throws_ok(
  $$ insert into storage.objects (bucket_id, name) values ('documents', 'aaaaaaaa-0000-0000-0000-000000000000/stray/file.jpg') $$,
  '42501', null,
  'Files can''t be uploaded without a Document'
);
select throws_ok(
  $$ insert into public.documents (household_id, item_id, file_path, file_name, mime_type, size_bytes)
     values ('aaaaaaaa-0000-0000-0000-000000000000', 'eeeeeeee-0000-0000-0000-000000000001',
             'dddddddd-0000-0000-0000-000000000000/x/bill.jpg', 'bill.jpg', 'image/jpeg', 10) $$,
  '42501', null,
  'A Document''s file lives under its own Household'
);
reset role;
insert into storage.objects (bucket_id, name)
values ('documents', 'aaaaaaaa-0000-0000-0000-000000000000/ffffffff-0000-0000-0000-000000000002/passport.pdf');
set local role authenticated;

-- Ravi: Shared things, but not Asha's Private passport or its file.
select pg_temp.act_as('22222222-2222-2222-2222-222222222222');
select results_eq($$ select name from public.items $$, $$ values ('Bedroom AC') $$, 'Other Members see Shared Items only');
select results_eq($$ select file_name from public.documents $$, $$ values ('bill.jpg') $$, 'and only their Documents');
select results_eq(
  $$ select name from storage.objects where bucket_id = 'documents' $$,
  $$ values ('aaaaaaaa-0000-0000-0000-000000000000/ffffffff-0000-0000-0000-000000000001/bill.jpg') $$,
  'A Private Item''s files are refused to other Members'
);
select throws_ok(
  $$ update public.items set is_private = true where name = 'Bedroom AC' $$,
  '42501', null,
  'Only whoever added an Item can make it Private'
);

-- Dev: nothing from Home.
select pg_temp.act_as('44444444-4444-4444-4444-444444444444');
select is_empty($$ select 1 from public.items $$, 'A non-Member sees no Items');
select is_empty($$ select 1 from storage.objects where bucket_id = 'documents' $$, 'or files');
select throws_ok(
  $$ insert into public.documents (household_id, item_id, file_path, file_name, mime_type, size_bytes)
     values ('dddddddd-0000-0000-0000-000000000000', 'eeeeeeee-0000-0000-0000-000000000001',
             'dddddddd-0000-0000-0000-000000000000/y/bill.jpg', 'bill.jpg', 'image/jpeg', 10) $$,
  '42501', null,
  'Nobody can attach Documents to someone else''s Items'
);

select * from finish();
rollback;
