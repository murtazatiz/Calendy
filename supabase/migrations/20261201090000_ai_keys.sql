-- AI keys (issue #20, D-007, D-015, D-025, D-038, ADR 0002).
--   * One key per person, for Claude, ChatGPT or Gemini.
--   * Stored encrypted (AES-256-GCM) with a server secret kept outside the database. Only the
--     server can write or read the encrypted value; nobody's app can ever read it back.
--   * A person can share their key with one of their Households, so Members without a key get
--     AI features. Sharing changes nothing about who can see what (D-038).

create table public.ai_keys (
  person_id uuid primary key references public.profiles (id) on delete cascade,
  provider text not null check (provider in ('anthropic', 'openai', 'google')),
  secret text not null,
  shared_household_id uuid references public.households (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.ai_keys is 'Each person''s own AI key, encrypted. The encrypted value is never readable from either app.';
comment on column public.ai_keys.secret is 'AES-256-GCM: base64 of iv, auth tag and ciphertext. Readable by the server only.';

create trigger ai_keys_set_updated_at
before update on public.ai_keys
for each row execute function public.set_updated_at();

alter table public.ai_keys enable row level security;

create policy "People see their own key's details"
on public.ai_keys for select to authenticated
using (person_id = (select auth.uid()));

create policy "People share their key only with their own Households"
on public.ai_keys for update to authenticated
using (person_id = (select auth.uid()))
with check (person_id = (select auth.uid()) and (shared_household_id is null or public.is_member(shared_household_id)));

create policy "People remove their own key"
on public.ai_keys for delete to authenticated
using (person_id = (select auth.uid()));

-- The encrypted value itself is never granted: only the server (service role) reads or writes it.
revoke all on public.ai_keys from anon, authenticated;
grant select (person_id, provider, shared_household_id, created_at, updated_at) on public.ai_keys to authenticated;
grant update (shared_household_id) on public.ai_keys to authenticated;
grant delete on public.ai_keys to authenticated;

-- Keys shared with the Households the signed-in person belongs to: which provider, and whose.
create function public.shared_ai_keys()
returns table (household_id uuid, provider text, owner_id uuid, owner_name text)
language sql
stable
security definer
set search_path = ''
as $$
  select k.shared_household_id, k.provider, k.person_id, p.name
  from public.ai_keys k
  join public.profiles p on p.id = k.person_id
  where k.shared_household_id is not null and public.is_member(k.shared_household_id);
$$;

revoke execute on function public.shared_ai_keys() from public, anon;
grant execute on function public.shared_ai_keys() to authenticated;
