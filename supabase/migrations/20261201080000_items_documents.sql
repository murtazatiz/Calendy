-- Items, Documents and My Stuff (issue #18, D-011, D-022, D-039, D-051).
--   * An Item is anything someone owns or holds that has papers or dates. Shared with its
--     Household by default; Private Items are visible only to whoever added them.
--   * Documents (bill photos, warranty cards, PDFs) are attached to an Item or a Reminder and
--     kept permanently in private storage. Who can open one follows what it's attached to.

create table public.items (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  created_by uuid default auth.uid() references public.profiles (id) on delete set null,
  is_private boolean not null default false,
  name text not null check (char_length(btrim(name)) between 1 and 100),
  kind text not null check (kind in ('appliance', 'gadget', 'vehicle', 'id_document', 'insurance', 'subscription', 'other')),
  brand text check (char_length(brand) <= 80),
  model text check (char_length(model) <= 80),
  purchase_date date,
  warranty_until date,
  policy_number text check (char_length(policy_number) <= 80),
  notes text check (char_length(notes) <= 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index items_household_idx on public.items (household_id);

comment on table public.items is 'Things a family owns or holds that have papers or dates: appliances, vehicles, passports, policies, subscriptions.';

create trigger items_set_updated_at
before update on public.items
for each row execute function public.set_updated_at();

alter table public.items enable row level security;

create policy "Members see Shared Items; Private ones only whoever added them"
on public.items for select to authenticated
using (public.is_member(household_id) and (not is_private or created_by = (select auth.uid())));

create policy "Members add Items to their Households"
on public.items for insert to authenticated
with check (public.is_member(household_id) and created_by = (select auth.uid()));

create policy "Members edit the Items they can see"
on public.items for update to authenticated
using (public.is_member(household_id) and (not is_private or created_by = (select auth.uid())))
with check (public.is_member(household_id));

create policy "Members delete the Items they can see"
on public.items for delete to authenticated
using (public.is_member(household_id) and (not is_private or created_by = (select auth.uid())));

revoke all on public.items from anon;
revoke update on public.items from authenticated;
grant update (household_id, is_private, name, kind, brand, model, purchase_date, warranty_until, policy_number, notes)
on public.items to authenticated;

create trigger items_guard_privacy
before update of is_private on public.items
for each row execute function public.guard_privacy();

-- An Item's own Reminders: warranty end, servicing, renewal (D-011).
alter table public.reminders add column item_id uuid references public.items (id) on delete set null;
create index reminders_item_idx on public.reminders (item_id);
grant update (item_id) on public.reminders to authenticated;

/* ---------- Documents ---------- */

create table public.documents (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  created_by uuid default auth.uid() references public.profiles (id) on delete set null,
  item_id uuid references public.items (id) on delete cascade,
  reminder_id uuid references public.reminders (id) on delete cascade,
  file_path text not null unique,
  file_name text not null check (char_length(file_name) between 1 and 200),
  mime_type text not null check (mime_type in ('image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif', 'application/pdf')),
  size_bytes integer not null check (size_bytes between 1 and 20971520),
  created_at timestamptz not null default now(),
  constraint documents_attached check (item_id is not null or reminder_id is not null)
);

create index documents_item_idx on public.documents (item_id);
create index documents_reminder_idx on public.documents (reminder_id);

comment on table public.documents is 'Bill photos, warranty cards and PDFs, kept permanently. They follow the Item or Reminder they belong to.';

alter table public.documents enable row level security;

-- Visible when what it's attached to is visible (the rules on items and reminders apply here).
create policy "Documents follow their Item or Reminder"
on public.documents for select to authenticated
using (
  (item_id is not null and exists (select 1 from public.items i where i.id = item_id))
  or (reminder_id is not null and exists (select 1 from public.reminders r where r.id = reminder_id))
);

create policy "People add Documents to things they can see, in their own name"
on public.documents for insert to authenticated
with check (
  created_by = (select auth.uid())
  and public.is_member(household_id)
  and split_part(file_path, '/', 1) = household_id::text
  and (item_id is null or exists (select 1 from public.items i where i.id = item_id and i.household_id = documents.household_id))
  and (reminder_id is null or exists (select 1 from public.reminders r where r.id = reminder_id and r.household_id = documents.household_id))
);

create policy "Whoever added a Document can remove it"
on public.documents for delete to authenticated
using (created_by = (select auth.uid()));

revoke all on public.documents from anon;
revoke update on public.documents from authenticated;

/* ---------- Storage: private, and only through a Document someone can see ---------- */

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('documents', 'documents', false, 20971520,
        array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif', 'application/pdf'])
on conflict (id) do nothing;

create policy "Files are uploaded for a Document the person just added"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'documents'
  and exists (select 1 from public.documents d where d.file_path = name and d.created_by = (select auth.uid()))
);

create policy "Files open for whoever can see their Document"
on storage.objects for select to authenticated
using (bucket_id = 'documents' and exists (select 1 from public.documents d where d.file_path = name));

create policy "Whoever added a Document can remove its file"
on storage.objects for delete to authenticated
using (
  bucket_id = 'documents'
  and exists (select 1 from public.documents d where d.file_path = name and d.created_by = (select auth.uid()))
);
