-- Search (issue #25): partial words, Documents by the words AI read, the Household filter, and
-- never anything the person isn't allowed to see.
begin;
create extension if not exists pgtap with schema extensions;
select plan(10);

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
  ('bbbbbbbb-0000-0000-0000-000000000000', 'Parents', '22222222-2222-2222-2222-222222222222'),
  ('dddddddd-0000-0000-0000-000000000000', 'Dev''s place', '44444444-4444-4444-4444-444444444444');
insert into public.household_members (household_id, person_id)
values
  ('aaaaaaaa-0000-0000-0000-000000000000', '11111111-1111-1111-1111-111111111111'),
  ('aaaaaaaa-0000-0000-0000-000000000000', '22222222-2222-2222-2222-222222222222'),
  ('bbbbbbbb-0000-0000-0000-000000000000', '22222222-2222-2222-2222-222222222222'),
  ('bbbbbbbb-0000-0000-0000-000000000000', '11111111-1111-1111-1111-111111111111'),
  ('dddddddd-0000-0000-0000-000000000000', '44444444-4444-4444-4444-444444444444');

-- Asha's AC and its bill (with what AI read), a Shared and a Private Reminder; Ravi's Private
-- Daikin purifier; Parents' Daikin service; Dev's Daikin, in a Household Asha isn't in.
insert into public.items (id, household_id, created_by, name, kind, brand, model)
values
  ('e0000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000000', '11111111-1111-1111-1111-111111111111', 'Bedroom AC', 'appliance', 'Daikin', 'FTKF50'),
  ('e0000000-0000-0000-0000-000000000004', 'dddddddd-0000-0000-0000-000000000000', '44444444-4444-4444-4444-444444444444', 'Dev''s Daikin AC', 'appliance', 'Daikin', null);
insert into public.items (id, household_id, created_by, name, kind, brand, is_private)
values ('e0000000-0000-0000-0000-000000000002', 'aaaaaaaa-0000-0000-0000-000000000000', '22222222-2222-2222-2222-222222222222', 'Ravi''s Daikin purifier', 'appliance', 'Daikin', true);
insert into public.documents (household_id, created_by, item_id, file_path, file_name, mime_type, size_bytes, ai_text)
values ('aaaaaaaa-0000-0000-0000-000000000000', '11111111-1111-1111-1111-111111111111', 'e0000000-0000-0000-0000-000000000001',
        'aaaaaaaa-0000-0000-0000-000000000000/d1/vijay-sales-bill.jpg', 'vijay-sales-bill.jpg', 'image/jpeg', 1000,
        'VIJAY SALES, Thane. Tax invoice 02/03/2026. Daikin 1.5 Ton Split AC FTKF50 ₹41,990. Warranty 1 year.');
insert into public.reminders (household_id, created_by, assignee_id, title, category, notes, is_private, important)
values
  ('aaaaaaaa-0000-0000-0000-000000000000', '11111111-1111-1111-1111-111111111111', '11111111-1111-1111-1111-111111111111', 'AC service', 'servicing', 'Call the Daikin technician', false, false),
  ('aaaaaaaa-0000-0000-0000-000000000000', '22222222-2222-2222-2222-222222222222', '22222222-2222-2222-2222-222222222222', 'Ravi''s secret gift', 'todo', 'Daikin voucher for Asha', true, false),
  ('bbbbbbbb-0000-0000-0000-000000000000', '22222222-2222-2222-2222-222222222222', '22222222-2222-2222-2222-222222222222', 'Parents'' Daikin service', 'servicing', null, false, false);

create function pg_temp.act_as(person text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', person, 'role', 'authenticated')::text, true);
$$;

set local role authenticated;
select pg_temp.act_as('11111111-1111-1111-1111-111111111111');

select set_eq(
  $$ select kind || ': ' || title from public.search_everything(array['daik']) $$,
  $$ values ('reminder: AC service'), ('reminder: Parents'' Daikin service'), ('item: Bedroom AC'), ('document: vijay-sales-bill.jpg') $$,
  'A partial word finds what Asha can see across her Households, and nothing else'
);
select is(
  (select count(*) from public.search_everything(array['daikin']) where title ilike '%purifier%' or title ilike '%secret%' or title ilike '%Dev%')::int, 0,
  'Never another Member''s Private things, nor anything from a Household she isn''t in'
);
select results_eq(
  $$ select kind, title, detail from public.search_everything(array['vijay', 'sales']) $$,
  $$ values ('document'::text, 'vijay-sales-bill.jpg'::text, 'Bedroom AC'::text) $$,
  'A shop''s name finds the bill and names the Item it belongs to'
);
select matches(
  (select snippet from public.search_everything(array['thane']) where kind = 'document'),
  '⟦THANE⟧|⟦Thane⟧',
  'The words AI read are shown with the match marked'
);
select is(
  (select count(*) from public.search_everything(array['ftkf']))::int, 2,
  'A model number finds the Item and its bill'
);
select set_eq(
  $$ select title from public.search_everything(array['daik'], 'bbbbbbbb-0000-0000-0000-000000000000') $$,
  $$ values ('Parents'' Daikin service') $$,
  'Search follows the Household filter'
);
select is(
  (select count(*) from public.search_everything(array['daik'], null, true) where title = 'Parents'' Daikin service')::int, 0,
  '...and Just mine'
);
select is((select count(*) from public.search_everything(array[]::text[]))::int, 0, 'Nothing to search for finds nothing');
select is((select count(*) from public.search_everything(array['daik', 'zzz']))::int, 0, 'Every word has to match');

select pg_temp.act_as('44444444-4444-4444-4444-444444444444');
select set_eq(
  $$ select title from public.search_everything(array['daikin']) $$,
  $$ values ('Dev''s Daikin AC') $$,
  'Dev only finds his own Household''s things'
);

select * from finish();
rollback;
