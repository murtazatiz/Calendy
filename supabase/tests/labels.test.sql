-- Labels (issue #8): seen only by whoever set them, and only for fellow Members.
begin;
create extension if not exists pgtap with schema extensions;
select plan(7);

insert into auth.users (id, email)
values
  ('11111111-1111-1111-1111-111111111111', 'asha@example.com'),
  ('22222222-2222-2222-2222-222222222222', 'ravi@example.com'),
  ('33333333-3333-3333-3333-333333333333', 'dev@example.com');
insert into public.profiles (id, name, username, colour)
values
  ('11111111-1111-1111-1111-111111111111', 'Asha', 'asha', 'teal'),
  ('22222222-2222-2222-2222-222222222222', 'Ravi', 'ravi', 'leaf'),
  ('33333333-3333-3333-3333-333333333333', 'Dev', 'dev', 'cocoa');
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

select lives_ok(
  $$ insert into public.member_labels (owner_id, person_id, label) values ('11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222', 'Hubby') $$,
  'A Member can give a fellow Member a Label'
);
select throws_ok(
  $$ insert into public.member_labels (owner_id, person_id, label) values ('11111111-1111-1111-1111-111111111111', '33333333-3333-3333-3333-333333333333', 'Stranger') $$,
  '42501', null,
  'Nobody can label someone outside their Households'
);
select throws_ok(
  $$ insert into public.member_labels (owner_id, person_id, label) values ('22222222-2222-2222-2222-222222222222', '11111111-1111-1111-1111-111111111111', 'Boss') $$,
  '42501', null,
  'Nobody can set a Label in someone else''s name'
);
select lives_ok(
  $$ update public.member_labels set label = 'Ravi ji' where person_id = '22222222-2222-2222-2222-222222222222' $$,
  'A Label can be changed'
);
select results_eq($$ select label from public.member_labels $$, $$ values ('Ravi ji') $$, 'People see their own Labels');

select pg_temp.act_as('22222222-2222-2222-2222-222222222222');
select is_empty($$ select 1 from public.member_labels $$, 'Nobody else sees them, not even the person labelled');

select pg_temp.act_as('11111111-1111-1111-1111-111111111111');
delete from public.member_labels where person_id = '22222222-2222-2222-2222-222222222222';
select is_empty($$ select 1 from public.member_labels $$, 'A Label can be removed, and the name shows again');

select * from finish();
rollback;
