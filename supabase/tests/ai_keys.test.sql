-- AI keys (issue #20): the encrypted key is never readable from the apps; sharing is limited
-- to one's own Households and grants nothing else.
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
values
  ('aaaaaaaa-0000-0000-0000-000000000000', 'Home', '11111111-1111-1111-1111-111111111111'),
  ('dddddddd-0000-0000-0000-000000000000', 'Dev''s place', '44444444-4444-4444-4444-444444444444');
insert into public.household_members (household_id, person_id)
values
  ('aaaaaaaa-0000-0000-0000-000000000000', '11111111-1111-1111-1111-111111111111'),
  ('aaaaaaaa-0000-0000-0000-000000000000', '22222222-2222-2222-2222-222222222222'),
  ('dddddddd-0000-0000-0000-000000000000', '44444444-4444-4444-4444-444444444444');
-- The server stores Asha's key (encrypted) and Ravi's Private Item.
insert into public.ai_keys (person_id, provider, secret) values ('11111111-1111-1111-1111-111111111111', 'anthropic', 'encrypted-value');
insert into public.items (household_id, created_by, name, kind, is_private)
values ('aaaaaaaa-0000-0000-0000-000000000000', '22222222-2222-2222-2222-222222222222', 'Ravi''s policy', 'insurance', true);

create function pg_temp.act_as(person text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', person, 'role', 'authenticated')::text, true);
$$;

set local role authenticated;
select pg_temp.act_as('11111111-1111-1111-1111-111111111111');
select results_eq($$ select provider from public.ai_keys $$, $$ values ('anthropic') $$, 'A person sees which key they saved');
select throws_ok($$ select secret from public.ai_keys $$, '42501', null, 'but never the key itself');
select throws_ok(
  $$ insert into public.ai_keys (person_id, provider, secret) values ('11111111-1111-1111-1111-111111111111', 'openai', 'plain-key') $$,
  '42501', null,
  'Keys are only saved by the server, which encrypts them'
);
select throws_ok(
  $$ update public.ai_keys set shared_household_id = 'dddddddd-0000-0000-0000-000000000000' $$,
  '42501', null,
  'A key can only be shared with one''s own Households'
);
select lives_ok($$ update public.ai_keys set shared_household_id = 'aaaaaaaa-0000-0000-0000-000000000000' $$, 'and is shared with one');
select is_empty($$ select 1 from public.items $$, 'Sharing a key shows its owner no one''s Private things');

select pg_temp.act_as('22222222-2222-2222-2222-222222222222');
select is_empty($$ select 1 from public.ai_keys $$, 'Other Members don''t see the key''s row');
select results_eq(
  $$ select provider, owner_name from public.shared_ai_keys() $$,
  $$ values ('anthropic', 'Asha') $$,
  'but do see that a Claude key is shared with their Household, and whose'
);

select pg_temp.act_as('44444444-4444-4444-4444-444444444444');
select is_empty($$ select 1 from public.shared_ai_keys() $$, 'Outsiders don''t');

select * from finish();
rollback;
