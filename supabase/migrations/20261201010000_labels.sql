-- Labels (issue #8, D-058): each person can give any fellow Member their own Label, such as
-- "Dad" or "Didi". Only the person who set a Label ever sees it; without one, the name shows.

create table public.member_labels (
  owner_id uuid not null references public.profiles (id) on delete cascade,
  person_id uuid not null references public.profiles (id) on delete cascade,
  label text not null check (char_length(btrim(label)) between 1 and 30),
  updated_at timestamptz not null default now(),
  primary key (owner_id, person_id),
  constraint member_labels_not_self check (owner_id <> person_id)
);

comment on table public.member_labels is 'What each person calls their fellow Members. Private to the person who set it.';

alter table public.member_labels enable row level security;

create policy "People see only their own Labels"
on public.member_labels for select
to authenticated
using (owner_id = (select auth.uid()));

create policy "People label their fellow Members"
on public.member_labels for insert
to authenticated
with check (owner_id = (select auth.uid()) and public.shares_household_with(person_id));

create policy "People change their own Labels"
on public.member_labels for update
to authenticated
using (owner_id = (select auth.uid()))
with check (owner_id = (select auth.uid()) and public.shares_household_with(person_id));

create policy "People remove their own Labels"
on public.member_labels for delete
to authenticated
using (owner_id = (select auth.uid()));

revoke all on public.member_labels from anon;
