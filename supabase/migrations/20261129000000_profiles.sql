-- Profiles: one per signed-in person (see GLOSSARY.md: Username).
-- A person chooses their name, Username and colour on first sign-in (issue #2).

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 60),
  -- Lowercase letters, digits and underscores; starts with a letter; 3 to 20 characters.
  -- Keep in sync with USERNAME_PATTERN in packages/core/src/people.ts.
  username text not null unique check (username ~ '^[a-z][a-z0-9_]{2,19}$'),
  -- Keep in sync with PERSON_COLOURS in packages/core/src/people.ts (a test checks this).
  colour text not null check (colour in ('teal', 'violet', 'rose', 'leaf', 'cocoa', 'plum', 'lagoon', 'olive')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.profiles is 'One per person: name, Username and colour.';

create function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger profiles_set_updated_at
before update on public.profiles
for each row execute function public.set_updated_at();

-- Row-level security: for now a person sees and changes only their own profile.
-- Households (issue #5) will let Members see each other.
alter table public.profiles enable row level security;

create policy "People can read their own profile"
on public.profiles for select
to authenticated
using (id = (select auth.uid()));

create policy "People can create their own profile"
on public.profiles for insert
to authenticated
with check (id = (select auth.uid()));

create policy "People can update their own profile"
on public.profiles for update
to authenticated
using (id = (select auth.uid()))
with check (id = (select auth.uid()));

revoke all on public.profiles from anon;

-- Lets the onboarding screen check a Username as the person types, without
-- exposing anyone's profile. Signed-in people only.
create function public.username_available(candidate text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select lower(candidate) ~ '^[a-z][a-z0-9_]{2,19}$'
    and not exists (
      select 1 from public.profiles where username = lower(candidate)
    );
$$;

revoke execute on function public.username_available(text) from public, anon;
grant execute on function public.username_available(text) to authenticated;
