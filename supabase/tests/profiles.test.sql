-- Who can see and change profiles, and the Username rules (issue #2).
begin;
create extension if not exists pgtap with schema extensions;
select plan(11);

insert into auth.users (id, email)
values
  ('11111111-1111-1111-1111-111111111111', 'asha@example.com'),
  ('22222222-2222-2222-2222-222222222222', 'ravi@example.com');

-- Both were invited (issue #4).
insert into public.invites (token_hash, used_by)
values ('test-invite-asha', '11111111-1111-1111-1111-111111111111'), ('test-invite-ravi', '22222222-2222-2222-2222-222222222222');

-- Act as Asha.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}', true);

select lives_ok(
  $$ insert into public.profiles (id, name, username, colour)
     values ('11111111-1111-1111-1111-111111111111', 'Asha', 'asha', 'teal') $$,
  'A person can create their own profile'
);

select throws_ok(
  $$ insert into public.profiles (id, name, username, colour)
     values ('22222222-2222-2222-2222-222222222222', 'Ravi', 'ravi', 'teal') $$,
  '42501', null,
  'A person cannot create a profile for someone else'
);

select ok(not public.username_available('asha'), 'A taken Username is unavailable');
select ok(not public.username_available('ASHA'), 'Usernames are case-insensitive');
select ok(public.username_available('meera'), 'A free Username is available');
select ok(not public.username_available('9lives'), 'A Username must start with a letter');

-- Act as Ravi.
select set_config('request.jwt.claims', '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}', true);

select throws_ok(
  $$ insert into public.profiles (id, name, username, colour)
     values ('22222222-2222-2222-2222-222222222222', 'Ravi', 'Ravi!', 'teal') $$,
  '23514', null,
  'A badly formed Username is refused by the database'
);

select throws_ok(
  $$ insert into public.profiles (id, name, username, colour)
     values ('22222222-2222-2222-2222-222222222222', 'Ravi', 'asha', 'leaf') $$,
  '23505', null,
  'Two people cannot share a Username'
);

select lives_ok(
  $$ insert into public.profiles (id, name, username, colour)
     values ('22222222-2222-2222-2222-222222222222', 'Ravi', 'ravi', 'leaf') $$,
  'A second person can create their own profile'
);

select is_empty(
  $$ select 1 from public.profiles where id = '11111111-1111-1111-1111-111111111111' $$,
  'A person cannot read someone else''s profile'
);

-- Signed-out visitors cannot probe Usernames.
reset role;
set local role anon;
select throws_ok(
  $$ select public.username_available('asha') $$,
  '42501', null,
  'Signed-out visitors cannot check Usernames'
);

select * from finish();
rollback;
