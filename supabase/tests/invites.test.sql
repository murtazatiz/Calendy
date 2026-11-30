-- Calendy invites (issue #4): only the Admin invites; each link works once, for 7 days.
begin;
create extension if not exists pgtap with schema extensions;
select plan(21);

insert into auth.users (id, email)
values
  ('11111111-1111-1111-1111-111111111111', 'owner@example.com'),
  ('22222222-2222-2222-2222-222222222222', 'member@example.com'),
  ('33333333-3333-3333-3333-333333333333', 'new@example.com'),
  ('44444444-4444-4444-4444-444444444444', 'late@example.com'),
  ('55555555-5555-5555-5555-555555555555', 'stranger@example.com');
insert into public.profiles (id, name, username, colour)
values
  ('11111111-1111-1111-1111-111111111111', 'Owner', 'owner', 'teal'),
  ('22222222-2222-2222-2222-222222222222', 'Member', 'member', 'leaf');
insert into public.admins (person_id) values ('11111111-1111-1111-1111-111111111111');

create function pg_temp.act_as(person text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', person, 'role', 'authenticated')::text, true);
$$;

set local role authenticated;

-- The Admin creates invites.
select pg_temp.act_as('11111111-1111-1111-1111-111111111111');
select ok(set_config('test.first', public.create_invite(), true) ~ '^[A-Za-z0-9_-]{24}$', 'The Admin can create an invite link');
select ok(set_config('test.second', public.create_invite(), true) <> current_setting('test.first'), 'Each link is different');
select is((select count(*)::int from public.invites where created_by = '11111111-1111-1111-1111-111111111111'), 2, 'The Admin sees their invites');
select is_empty(
  format('select 1 from public.invites where token_hash = %L', current_setting('test.first')),
  'The link itself is never stored, only its hash'
);
select is(public.invite_status(current_setting('test.first')), 'valid', 'A new link is valid');

-- A Member who isn't the Admin can't.
select pg_temp.act_as('22222222-2222-2222-2222-222222222222');
select throws_ok($$ select public.create_invite() $$, '42501', null, 'Only the Admin can create invites');
select is_empty($$ select 1 from public.invites $$, 'Only the Admin can see invites');
select throws_ok(
  format('select public.revoke_invite(%L)', (select id from public.invites limit 1)),
  '42501', null, 'Only the Admin can revoke invites'
);

-- A new person can't set up an account without an invite.
select pg_temp.act_as('55555555-5555-5555-5555-555555555555');
select ok(not public.may_join(), 'Someone without an invite may not join');
select throws_ok(
  $$ insert into public.profiles (id, name, username, colour) values ('55555555-5555-5555-5555-555555555555', 'Stranger', 'stranger', 'rose') $$,
  '42501', null, 'Without an invite, no profile can be created'
);
select is(public.redeem_invite('made-up-link'), 'unknown', 'A made-up link is refused');

-- With one, they can, once.
select pg_temp.act_as('33333333-3333-3333-3333-333333333333');
select is(public.redeem_invite(current_setting('test.first')), 'ok', 'An invited person can use their link');
select lives_ok(
  $$ insert into public.profiles (id, name, username, colour) values ('33333333-3333-3333-3333-333333333333', 'New', 'newbie', 'plum') $$,
  'and then set up their account'
);
select is(public.invite_status(current_setting('test.first')), 'used', 'The link is now used');

select pg_temp.act_as('55555555-5555-5555-5555-555555555555');
select is(public.redeem_invite(current_setting('test.first')), 'used', 'A used link is refused for anyone else');

select pg_temp.act_as('11111111-1111-1111-1111-111111111111');
select is(
  (select used_by_username from public.list_invites() where used_at is not null),
  'newbie',
  'The Admin sees who used each link'
);
select pg_temp.act_as('22222222-2222-2222-2222-222222222222');
select is_empty($$ select 1 from public.list_invites() $$, 'Nobody else can list invites');

-- Revoked and expired links are refused.
reset role;
select set_config('test.second_id', (select id::text from public.invites where token_hash = public.invite_hash(current_setting('test.second'))), true);
set local role authenticated;
select pg_temp.act_as('11111111-1111-1111-1111-111111111111');
select lives_ok(
  format('select public.revoke_invite(%L)', current_setting('test.second_id')),
  'The Admin can revoke a link'
);
select pg_temp.act_as('55555555-5555-5555-5555-555555555555');
select is(public.redeem_invite(current_setting('test.second')), 'revoked', 'A revoked link is refused');

reset role;
select set_config('test.third', public.issue_invite('11111111-1111-1111-1111-111111111111'), true);
update public.invites set expires_at = now() - interval '1 minute' where token_hash = public.invite_hash(current_setting('test.third'));
set local role authenticated;
select pg_temp.act_as('44444444-4444-4444-4444-444444444444');
select is(public.redeem_invite(current_setting('test.third')), 'expired', 'A link older than 7 days is refused');

-- Signed-out visitors can check a link, and nothing more.
reset role;
set local role anon;
select throws_ok($$ select public.create_invite() $$, '42501', null, 'Signed-out visitors cannot create invites');

select * from finish();
rollback;
