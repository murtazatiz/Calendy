-- Search (issue #25, D-086): Reminders by title, notes and Category; Items by name and details;
-- Documents by file name and the words AI read from them. Words match from their start, so
-- "daik" finds "Daikin", in any language (the 'simple' configuration keeps words as written).
-- The search runs with the caller's own rights, so the visibility rules decide what it can find.

alter table public.reminders
  add column search tsvector generated always as (
    to_tsvector('simple'::regconfig, coalesce(title, '') || ' ' || coalesce(notes, '') || ' ' || category)
  ) stored;
create index reminders_search_idx on public.reminders using gin (search);

alter table public.items
  add column search tsvector generated always as (
    to_tsvector(
      'simple'::regconfig,
      coalesce(name, '') || ' ' || replace(kind, '_', ' ') || ' ' || coalesce(brand, '') || ' ' || coalesce(model, '') || ' '
        || coalesce(policy_number, '') || ' ' || coalesce(notes, '')
    )
  ) stored;
create index items_search_idx on public.items using gin (search);

-- File names are split at dots, dashes and underscores, so "croma-bill.png" is found by "bill".
alter table public.documents
  add column search tsvector generated always as (
    to_tsvector('simple'::regconfig, regexp_replace(file_name, '[._-]+', ' ', 'g') || ' ' || coalesce(ai_text, ''))
  ) stored;
create index documents_search_idx on public.documents using gin (search);

-- p_terms: the words searched for (packages/core: searchTerms), each matched from its start.
-- p_household: one Household, or null for all of them. p_mine: only what's mine (the "Just
-- mine" filter): Reminders I added or that are for me, and Items and Documents I added.
create function public.search_everything(p_terms text[], p_household uuid default null, p_mine boolean default false)
returns table (
  kind text,
  id uuid,
  household_id uuid,
  title text,
  detail text,
  snippet text,
  item_id uuid,
  reminder_id uuid,
  due_date date,
  rank real
)
language sql
stable
set search_path = ''
as $$
  with q as (
    select to_tsquery('simple'::regconfig, string_agg(quote_literal(t) || ':*', ' & ')) as query
    from unnest(p_terms) as t
    where btrim(t) <> ''
    having count(*) > 0
  ),
  found_reminders as (
    select 'reminder'::text, r.id, r.household_id, r.title, r.category,
           case when r.notes is not null and to_tsvector('simple'::regconfig, r.notes) @@ q.query
             then ts_headline('simple'::regconfig, r.notes, q.query, 'StartSel=⟦, StopSel=⟧, MaxWords=18, MinWords=6, ShortWord=2, MaxFragments=1') end,
           r.item_id, r.id, r.due_date, ts_rank(r.search, q.query)
    from public.reminders r, q
    where r.search @@ q.query
      and (p_household is null or r.household_id = p_household)
      and (not p_mine or r.created_by = (select auth.uid()) or r.assignee_id = (select auth.uid()))
    order by ts_rank(r.search, q.query) desc, r.due_date nulls last
    limit 20
  ),
  found_items as (
    select 'item'::text, i.id, i.household_id, i.name, concat_ws(' ', i.brand, i.model),
           null::text, i.id, null::uuid, i.warranty_until, ts_rank(i.search, q.query)
    from public.items i, q
    where i.search @@ q.query
      and (p_household is null or i.household_id = p_household)
      and (not p_mine or i.created_by = (select auth.uid()))
    order by ts_rank(i.search, q.query) desc, i.name
    limit 20
  ),
  found_documents as (
    -- Filed Documents only: one still waiting in To review is found there.
    select 'document'::text, d.id, d.household_id, d.file_name, coalesce(i.name, r.title),
           case when d.ai_text is not null and to_tsvector('simple'::regconfig, d.ai_text) @@ q.query
             then ts_headline('simple'::regconfig, d.ai_text, q.query, 'StartSel=⟦, StopSel=⟧, MaxWords=18, MinWords=6, ShortWord=2, MaxFragments=1') end,
           d.item_id, d.reminder_id, null::date, ts_rank(d.search, q.query)
    from public.documents d
    cross join q
    left join public.items i on i.id = d.item_id
    left join public.reminders r on r.id = d.reminder_id
    where d.search @@ q.query
      and (d.item_id is not null or d.reminder_id is not null)
      and (p_household is null or d.household_id = p_household)
      and (not p_mine or d.created_by = (select auth.uid()))
    order by ts_rank(d.search, q.query) desc, d.created_at desc
    limit 20
  )
  select * from found_reminders
  union all select * from found_items
  union all select * from found_documents
$$;

revoke execute on function public.search_everything(text[], uuid, boolean) from public, anon;
grant execute on function public.search_everything(text[], uuid, boolean) to authenticated;
