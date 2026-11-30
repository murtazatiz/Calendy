-- Households: create one, ask people to join, accept or decline, belong to several (issue #5).
begin;
create extension if not exists pgtap with schema extensions;
select plan(27);

insert into auth.users (id, email)
values
  ('11111111-1111-1111-1111-111111111111', 'asha@example.com'),
  ('22222222-2222-2222-2222-222222222222', 'ravi@example.com'),
  ('33333333-3333-3333-3333-333333333333', 'Meera@Example.com'),
  ('44444444-4444-4444-4444-444444444444', 'dev@example.com'),
  ('55555555-5555-5555-5555-555555555555', 'new@example.com');

insert into public.profiles (id, name, username, colour)
values
  ('11111111-1111-1111-1111-111111111111', 'Asha', 'asha', 'teal'),
  ('22222222-2222-2222-2222-222222222222', 'Ravi', 'ravi', 'leaf'),
  ('33333333-3333-3333-3333-333333333333', 'Meera', 'meera', 'rose'),
  ('44444444-4444-4444-4444-444444444444', 'Dev', 'dev', 'cocoa');
-- new@example.com has signed in but not picked a Username yet.

create function pg_temp.act_as(person text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', person, 'role', 'authenticated')::text, true);
$$;
create function pg_temp.home() returns uuid language sql as $$
  select current_setting('test.home')::uuid;
$$;

set local role authenticated;

-- Asha creates her Household.
select pg_temp.act_as('11111111-1111-1111-1111-111111111111');
select ok(
  set_config('test.home', public.create_household('  Home ')::text, true) is not null,
  'A person can create their Household'
);
select throws_ok(
  $$ select public.create_household('Second home') $$,
  '23505', null,
  'A person can create only one Household'
);
select results_eq(
  $$ select name from public.households $$, $$ values ('Home') $$,
  'The creator is its first Member and sees it, name tidied'
);
select throws_ok(
  $$ insert into public.households (name, created_by) values ('Sneaky', '11111111-1111-1111-1111-111111111111') $$,
  '42501', null,
  'Households can only be created through create_household'
);

-- Asha asks people to join.
select is(public.request_household_member(pg_temp.home(), 'ravi'), 'asked', 'A Member can ask someone by Username');
select is(public.request_household_member(pg_temp.home(), ' @Ravi '), 'already_asked', 'Asking twice is noticed, "@" and case ignored');
select is(public.request_household_member(pg_temp.home(), 'meera@example.COM'), 'asked', 'A Member can ask someone by email, any case');
select is(public.request_household_member(pg_temp.home(), 'nobody'), 'not_found', 'An unknown Username is reported');
select is(public.request_household_member(pg_temp.home(), 'new@example.com'), 'not_found', 'Someone without a profile yet cannot be asked');
select is(public.request_household_member(pg_temp.home(), 'asha'), 'self', 'Asking yourself is reported');
select results_eq(
  $$ select username from public.household_pending_requests(pg_temp.home()) $$,
  $$ values ('ravi'), ('meera') $$,
  'Members see who their Household is waiting on'
);

-- Dev is not a Member.
select pg_temp.act_as('44444444-4444-4444-4444-444444444444');
select is_empty($$ select 1 from public.households $$, 'A non-Member cannot see a Household');
select is_empty($$ select 1 from public.household_members $$, 'A non-Member cannot see its Members');
select is_empty($$ select 1 from public.household_pending_requests(pg_temp.home()) $$, 'A non-Member cannot see its requests');
select throws_ok(
  format('select public.request_household_member(%L, %L)', pg_temp.home(), 'dev'),
  '42501', null,
  'A non-Member cannot add people, including themselves'
);
select throws_ok(
  format('insert into public.household_members (household_id, person_id) values (%L, %L)', pg_temp.home(), '44444444-4444-4444-4444-444444444444'),
  '42501', null,
  'Nobody can make themselves a Member directly'
);

-- Ravi has a request waiting.
select pg_temp.act_as('22222222-2222-2222-2222-222222222222');
select results_eq(
  $$ select household_name, asked_by_name, asked_by_username from public.my_household_requests() $$,
  $$ values ('Home', 'Asha', 'asha') $$,
  'The invited person sees the request, from whom and for which Household'
);
select is_empty($$ select 1 from public.households $$, 'Before accepting, they are not a Member and cannot see inside');

select pg_temp.act_as('44444444-4444-4444-4444-444444444444');
select throws_ok(
  format('select public.answer_household_request(%L, true)', (select id from public.household_requests limit 1)),
  'P0002', null,
  'Nobody can accept a request on someone else''s behalf'
);

select pg_temp.act_as('22222222-2222-2222-2222-222222222222');
select lives_ok(
  $$ select public.answer_household_request((select id from public.my_household_requests()), true) $$,
  'The invited person can accept'
);
select results_eq(
  $$ select p.username from public.household_members m join public.profiles p on p.id = m.person_id order by p.username $$,
  $$ values ('asha'), ('ravi') $$,
  'After accepting, Members see each other''s profiles'
);

-- Ravi creates his own Household too, and belongs to both.
select lives_ok($$ select public.create_household('Ravi''s flat') $$, 'A Member of someone else''s Household can still create their own');
select results_eq(
  $$ select name from public.households order by name $$,
  $$ values ('Home'), ('Ravi''s flat') $$,
  'A person can belong to several Households'
);

-- Meera declines.
select pg_temp.act_as('33333333-3333-3333-3333-333333333333');
select lives_ok(
  $$ select public.answer_household_request((select id from public.my_household_requests()), false) $$,
  'The invited person can decline'
);
select is_empty($$ select 1 from public.households $$, 'Declining makes nobody a Member');

-- Back to Asha: her Household is unchanged by Ravi's new one, and Meera stays private.
select pg_temp.act_as('11111111-1111-1111-1111-111111111111');
select results_eq(
  $$ select name from public.households $$, $$ values ('Home') $$,
  'Joining Ravi''s flat would need its own request; Asha sees only Home'
);
select is_empty(
  $$ select 1 from public.profiles where username in ('meera', 'dev') $$,
  'People who are not fellow Members stay invisible'
);

select * from finish();
rollback;
