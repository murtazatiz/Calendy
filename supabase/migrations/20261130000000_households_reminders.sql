-- Households (issue #5) and Reminders (issues #6 and #7).
-- Who can see what is decided here, by the database itself (ADR 0001):
--   * A Household and its Members are visible only to its Members.
--   * Nobody joins a Household without accepting a request (D-045).
--   * A Shared Reminder is visible to every Member of its Household; a Private one only to
--     its creator and its Assignee (D-036, D-057).

/* ---------- Households ---------- */

create table public.households (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 60),
  -- Each person creates at most one Household (D-062). If they delete their account, the
  -- Household and its Shared things stay with the family (D-052).
  created_by uuid unique references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.households is 'A group of people who share Reminders and Items.';

create table public.household_members (
  household_id uuid not null references public.households (id) on delete cascade,
  person_id uuid not null references public.profiles (id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (household_id, person_id)
);

create index household_members_person_idx on public.household_members (person_id);

comment on table public.household_members is 'Who belongs to which Household. A person can belong to several.';

-- A Member asks someone already on Calendy to join; that person accepts or declines.
create table public.household_requests (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  person_id uuid not null references public.profiles (id) on delete cascade,
  requested_by uuid references public.profiles (id) on delete set null,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined')),
  created_at timestamptz not null default now(),
  answered_at timestamptz
);

create unique index household_requests_one_pending
on public.household_requests (household_id, person_id)
where status = 'pending';

create index household_requests_person_idx on public.household_requests (person_id) where status = 'pending';

comment on table public.household_requests is 'Requests to join a Household, waiting for the person to accept or decline.';

create trigger households_set_updated_at
before update on public.households
for each row execute function public.set_updated_at();

/* ---------- Membership checks used by the access rules ---------- */
-- These run with the owner's rights so the rules can look at memberships without
-- the rules on household_members applying to themselves (which would loop).

create function public.is_member(target uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.household_members
    where household_id = target and person_id = (select auth.uid())
  );
$$;

create function public.is_member_of(target uuid, person uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.household_members
    where household_id = target and person_id = person
  )
  -- Only answer about Households the asker belongs to.
  and exists (
    select 1 from public.household_members
    where household_id = target and person_id = (select auth.uid())
  );
$$;

create function public.shares_household_with(person uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.household_members mine
    join public.household_members theirs on theirs.household_id = mine.household_id
    where mine.person_id = (select auth.uid()) and theirs.person_id = person
  );
$$;

/* ---------- Access rules: Households ---------- */

alter table public.households enable row level security;
alter table public.household_members enable row level security;
alter table public.household_requests enable row level security;

create policy "Members can see their Households"
on public.households for select
to authenticated
using (public.is_member(id));

create policy "The creator can rename their Household"
on public.households for update
to authenticated
using (created_by = (select auth.uid()))
with check (created_by = (select auth.uid()));

create policy "Members can see each other"
on public.household_members for select
to authenticated
using (public.is_member(household_id));

create policy "People see requests to them, and Members see their Household's"
on public.household_requests for select
to authenticated
using (person_id = (select auth.uid()) or public.is_member(household_id));

-- Creating a Household, asking someone to join and answering a request all go through
-- the functions below, so there are no insert, update or delete rules for these tables.

revoke all on public.households, public.household_members, public.household_requests from anon;

-- Fellow Members can see each other's name, Username and colour (was: own profile only).
drop policy "People can read their own profile" on public.profiles;

create policy "People can read their own profile and their fellow Members'"
on public.profiles for select
to authenticated
using (id = (select auth.uid()) or public.shares_household_with(id));

/* ---------- Household actions ---------- */

-- Creates the person's one Household (D-062) with them as its first Member.
-- A second attempt fails with unique_violation (23505).
create function public.create_household(household_name text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
  new_id uuid;
begin
  if me is null or not exists (select 1 from public.profiles where id = me) then
    raise exception 'Set up your profile first' using errcode = '42501';
  end if;
  insert into public.households (name, created_by) values (btrim(household_name), me) returning id into new_id;
  insert into public.household_members (household_id, person_id) values (new_id, me);
  return new_id;
end;
$$;

-- A Member asks someone already on Calendy to join, by Username (with or without "@")
-- or email address. Returns what happened, so the app can say so in plain words:
--   'asked', 'not_found', 'self', 'already_member', 'already_asked'.
create function public.request_household_member(target uuid, who text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
  wanted text := lower(btrim(coalesce(who, '')));
  found uuid;
begin
  if not public.is_member(target) then
    raise exception 'Only Members can add people to a Household' using errcode = '42501';
  end if;

  if wanted like '_%@_%' then
    select p.id into found
    from auth.users u join public.profiles p on p.id = u.id
    where lower(u.email) = wanted;
  else
    select id into found from public.profiles where username = ltrim(wanted, '@');
  end if;

  if found is null then return 'not_found'; end if;
  if found = me then return 'self'; end if;
  if exists (select 1 from public.household_members where household_id = target and person_id = found) then
    return 'already_member';
  end if;
  if exists (
    select 1 from public.household_requests
    where household_id = target and person_id = found and status = 'pending'
  ) then
    return 'already_asked';
  end if;

  insert into public.household_requests (household_id, person_id, requested_by) values (target, found, me);
  return 'asked';
end;
$$;

-- The invited person accepts or declines. Joining moves nothing (D-066).
create function public.answer_household_request(request uuid, accept boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
  target uuid;
begin
  update public.household_requests
  set status = case when accept then 'accepted' else 'declined' end, answered_at = now()
  where id = request and person_id = me and status = 'pending'
  returning household_id into target;

  if target is null then
    raise exception 'That request is no longer waiting' using errcode = 'P0002';
  end if;

  if accept then
    insert into public.household_members (household_id, person_id) values (target, me)
    on conflict do nothing;
  end if;
end;
$$;

-- Requests waiting for the signed-in person, with who asked and from which Household.
create function public.my_household_requests()
returns table (
  id uuid,
  household_id uuid,
  household_name text,
  asked_by_name text,
  asked_by_username text,
  created_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select r.id, h.id, h.name, p.name, p.username, r.created_at
  from public.household_requests r
  join public.households h on h.id = r.household_id
  left join public.profiles p on p.id = r.requested_by
  where r.person_id = (select auth.uid()) and r.status = 'pending'
  order by r.created_at;
$$;

-- People a Household is waiting on, for its Members.
create function public.household_pending_requests(target uuid)
returns table (
  id uuid,
  name text,
  username text,
  created_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select r.id, p.name, p.username, r.created_at
  from public.household_requests r
  join public.profiles p on p.id = r.person_id
  where r.household_id = target and r.status = 'pending' and public.is_member(target)
  order by r.created_at;
$$;

/* ---------- Reminders ---------- */

create table public.reminders (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  created_by uuid default auth.uid() references public.profiles (id) on delete set null,
  assignee_id uuid default auth.uid() references public.profiles (id) on delete set null,
  is_private boolean not null default false,
  title text not null check (char_length(btrim(title)) between 1 and 140),
  notes text check (char_length(notes) <= 2000),
  -- Keep in sync with CATEGORIES in packages/core/src/reminder-rules/categories.ts (a test checks this).
  category text not null check (category in ('medicine', 'bill', 'appointment', 'servicing', 'warranty', 'renewal', 'chore', 'todo')),
  -- The app sets this from the Category's default (D-047); anyone can switch it.
  important boolean not null,
  -- A calendar date and a wall-clock time, read in each person's own time zone (D-026).
  due_date date,
  due_time time,
  done_at timestamptz,
  done_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint reminders_time_needs_date check (due_time is null or due_date is not null)
);

create index reminders_household_idx on public.reminders (household_id);
create index reminders_assignee_idx on public.reminders (assignee_id);

comment on table public.reminders is 'Everything to do or remember: medicines, bills, chores, appointments and to-dos.';

create trigger reminders_set_updated_at
before update on public.reminders
for each row execute function public.set_updated_at();

-- Done is stamped by the database: when, and by whom (D-020). Undoing clears both.
create function public.stamp_done()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.done_at is null then
    new.done_by := null;
  elsif tg_op = 'INSERT' or old.done_at is null then
    new.done_at := now();
    new.done_by := (select auth.uid());
  else
    new.done_at := old.done_at;
    new.done_by := old.done_by;
  end if;
  return new;
end;
$$;

create trigger reminders_stamp_done
before insert or update of done_at on public.reminders
for each row execute function public.stamp_done();

-- Only the creator decides whether their Reminder is Private.
create function public.guard_privacy()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.is_private is distinct from old.is_private and old.created_by is distinct from (select auth.uid()) then
    raise exception 'Only the person who added a Reminder can make it Private or Shared' using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger reminders_guard_privacy
before update of is_private on public.reminders
for each row execute function public.guard_privacy();

alter table public.reminders enable row level security;

create policy "Members see Shared Reminders; Private ones only their creator and Assignee"
on public.reminders for select
to authenticated
using (
  public.is_member(household_id)
  and (not is_private or created_by = (select auth.uid()) or assignee_id = (select auth.uid()))
);

create policy "Members add Reminders to their Households, for fellow Members"
on public.reminders for insert
to authenticated
with check (
  public.is_member(household_id)
  and created_by = (select auth.uid())
  and (assignee_id is null or public.is_member_of(household_id, assignee_id))
);

create policy "Members edit the Reminders they can see"
on public.reminders for update
to authenticated
using (
  public.is_member(household_id)
  and (not is_private or created_by = (select auth.uid()) or assignee_id = (select auth.uid()))
)
with check (
  public.is_member(household_id)
  and (assignee_id is null or public.is_member_of(household_id, assignee_id))
);

create policy "Members delete the Reminders they can see"
on public.reminders for delete
to authenticated
using (
  public.is_member(household_id)
  and (not is_private or created_by = (select auth.uid()) or assignee_id = (select auth.uid()))
);

-- Who created a Reminder, and when, never changes.
revoke all on public.reminders from anon;
revoke update on public.reminders from authenticated;
grant update (household_id, assignee_id, is_private, title, notes, category, important, due_date, due_time, done_at)
on public.reminders to authenticated;

/* ---------- Who may call what ---------- */

revoke execute on function
  public.is_member(uuid),
  public.is_member_of(uuid, uuid),
  public.shares_household_with(uuid),
  public.create_household(text),
  public.request_household_member(uuid, text),
  public.answer_household_request(uuid, boolean),
  public.my_household_requests(),
  public.household_pending_requests(uuid)
from public, anon;

grant execute on function
  public.is_member(uuid),
  public.is_member_of(uuid, uuid),
  public.shares_household_with(uuid),
  public.create_household(text),
  public.request_household_member(uuid, text),
  public.answer_household_request(uuid, boolean),
  public.my_household_requests(),
  public.household_pending_requests(uuid)
to authenticated;
