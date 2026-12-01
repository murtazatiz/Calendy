-- Links (issue #24): a Suggestion can come from a pasted web page, and only http(s) ones are kept.
begin;
create extension if not exists pgtap with schema extensions;
select plan(4);

insert into auth.users (id, email) values ('11111111-1111-1111-1111-111111111111', 'asha@example.com'), ('22222222-2222-2222-2222-222222222222', 'ravi@example.com');
insert into public.profiles (id, name, username, colour)
values ('11111111-1111-1111-1111-111111111111', 'Asha', 'asha', 'teal'), ('22222222-2222-2222-2222-222222222222', 'Ravi', 'ravi', 'leaf');
insert into public.households (id, name, created_by) values ('aaaaaaaa-0000-0000-0000-000000000000', 'Home', '11111111-1111-1111-1111-111111111111');
insert into public.household_members (household_id, person_id)
values ('aaaaaaaa-0000-0000-0000-000000000000', '11111111-1111-1111-1111-111111111111'), ('aaaaaaaa-0000-0000-0000-000000000000', '22222222-2222-2222-2222-222222222222');

create function pg_temp.act_as(person text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', person, 'role', 'authenticated')::text, true);
$$;

set local role authenticated;
select pg_temp.act_as('11111111-1111-1111-1111-111111111111');

select lives_ok(
  $$ insert into public.suggestions (household_id, source_url) values ('aaaaaaaa-0000-0000-0000-000000000000', 'https://in.bookmyshow.com/events/sunburn') $$,
  'A Member can ask AI to read a web page'
);
select throws_ok(
  $$ insert into public.suggestions (household_id, source_url) values ('aaaaaaaa-0000-0000-0000-000000000000', 'javascript:alert(1)') $$,
  '23514', null,
  'Only http and https links are kept'
);
select throws_ok(
  $$ insert into public.suggestions (household_id, source_url) values ('aaaaaaaa-0000-0000-0000-000000000000', 'file:///etc/passwd') $$,
  '23514', null,
  '...not files on the server'
);

select pg_temp.act_as('22222222-2222-2222-2222-222222222222');
select is((select count(*) from public.suggestions)::int, 0, 'Someone else''s link stays in their own To review');

select * from finish();
rollback;
