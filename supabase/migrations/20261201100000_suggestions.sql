-- AI Suggestions (issue #21, D-013, D-050).
--   * A person uploads a bill and asks AI to read it. The file becomes a Document that isn't
--     filed anywhere yet, and a Suggestion that waits in that person's To review.
--   * The web server reads the file with the person's AI key and writes what it found into
--     the Suggestion. Only the server can do that: people can't edit a Suggestion directly.
--   * Approve files the Document with what was saved; Dismiss deletes both.

/* ---------- Documents: AI-read text, and files waiting in a Suggestion ---------- */

alter table public.documents add column ai_text text check (char_length(ai_text) <= 8000);
comment on column public.documents.ai_text is 'The words AI read from the file, kept for search (#25).';

-- A Document waiting in a Suggestion isn't attached to anything yet.
alter table public.documents drop constraint documents_attached;

drop policy "Documents follow their Item or Reminder" on public.documents;
create policy "Documents follow their Item or Reminder; unfiled ones only whoever added them"
on public.documents for select to authenticated
using (
  (item_id is not null and exists (select 1 from public.items i where i.id = item_id))
  or (reminder_id is not null and exists (select 1 from public.reminders r where r.id = reminder_id))
  or (item_id is null and reminder_id is null and created_by = (select auth.uid()))
);

/* ---------- Suggestions ---------- */

create table public.suggestions (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  created_by uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  document_id uuid references public.documents (id) on delete set null,
  status text not null default 'reading' check (status in ('reading', 'ready', 'failed', 'approved')),
  provider text check (provider in ('anthropic', 'openai', 'google')),
  -- What the AI read and the lines it proposes (packages/core/src/suggestions.ts).
  proposal jsonb,
  problem text check (char_length(problem) <= 40),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index suggestions_created_by_idx on public.suggestions (created_by, status);
create index suggestions_document_idx on public.suggestions (document_id);

comment on table public.suggestions is 'What AI proposes after reading a Document. Nothing is created until the person approves (D-013).';

create trigger suggestions_set_updated_at
before update on public.suggestions
for each row execute function public.set_updated_at();

alter table public.suggestions enable row level security;

create policy "People see their own Suggestions"
on public.suggestions for select to authenticated
using (created_by = (select auth.uid()));

create policy "People ask AI to read their own unfiled Documents"
on public.suggestions for insert to authenticated
with check (
  created_by = (select auth.uid())
  and public.is_member(household_id)
  and status = 'reading'
  and proposal is null
  and problem is null
  and (
    document_id is null
    or exists (
      select 1 from public.documents d
      where d.id = document_id and d.created_by = (select auth.uid()) and d.item_id is null and d.reminder_id is null
    )
  )
);

create policy "People dismiss their own Suggestions"
on public.suggestions for delete to authenticated
using (created_by = (select auth.uid()));

revoke all on public.suggestions from anon;
revoke update on public.suggestions from authenticated;

/* ---------- Approving: file the Document with what was saved ---------- */

-- Called after the person saved an Item or Reminder from a Suggestion (or filled the form in
-- by hand after a failed read). It must be something they added themselves.
create function public.approve_suggestion(p_suggestion uuid, p_item uuid default null, p_reminder uuid default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_document uuid;
  v_household uuid;
begin
  select document_id into v_document
  from public.suggestions
  where id = p_suggestion and created_by = (select auth.uid()) and status <> 'approved'
  for update;
  if not found then
    raise exception 'That Suggestion isn''t waiting for you' using errcode = '42501';
  end if;

  if p_item is not null then
    select household_id into v_household from public.items
    where id = p_item and created_by = (select auth.uid()) and public.is_member(household_id);
  elsif p_reminder is not null then
    select household_id into v_household from public.reminders
    where id = p_reminder and created_by = (select auth.uid()) and public.is_member(household_id);
  end if;
  if v_household is null then
    raise exception 'File it with something you added' using errcode = '42501';
  end if;

  if v_document is not null then
    update public.documents
    set household_id = v_household,
        item_id = p_item,
        reminder_id = case when p_item is null then p_reminder end
    where id = v_document and item_id is null and reminder_id is null;
  end if;

  update public.suggestions
  set status = 'approved', household_id = v_household
  where id = p_suggestion;
end;
$$;

revoke execute on function public.approve_suggestion(uuid, uuid, uuid) from public, anon;
grant execute on function public.approve_suggestion(uuid, uuid, uuid) to authenticated;
