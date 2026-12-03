-- A Household's own Categories, and changing one Reminder's rules (issue #26, D-040, D-028).
--   * Members add Categories to a Household, shared by all its Members. Each sets whether its
--     Reminders are Important by default, what happens when they aren't done, and their Alerts.
--   * A Reminder in one of them keeps the built-in 'todo' underneath (so apps that don't know
--     about it yet still show it), with custom_category_id saying which.
--   * Any Reminder except a medicine can change its own Alerts and "when not done".
--   * reminders_with_rules works out each Reminder's rules in force in one place, for every
--     screen and for the Alert sender.

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  created_by uuid default auth.uid() references public.profiles (id) on delete set null,
  name text not null check (char_length(btrim(name)) between 1 and 40),
  important boolean not null default false,
  when_not_done text not null check (when_not_done in ('carry', 'overdue', 'pass')),
  alert_offsets jsonb not null default '[{"kind": "days", "days": 0}]'
    check (jsonb_typeof(alert_offsets) = 'array' and jsonb_array_length(alert_offsets) <= 5),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index categories_one_name_per_household on public.categories (household_id, lower(btrim(name)));

comment on table public.categories is 'A Household''s own Categories, with their default Alerts, "when not done" and Important.';

create trigger categories_set_updated_at
before update on public.categories
for each row execute function public.set_updated_at();

alter table public.categories enable row level security;

create policy "Members see their Households' Categories"
on public.categories for select to authenticated
using (public.is_member(household_id));

create policy "Members add Categories to their Households"
on public.categories for insert to authenticated
with check (public.is_member(household_id) and created_by = (select auth.uid()));

create policy "Members change their Households' Categories"
on public.categories for update to authenticated
using (public.is_member(household_id))
with check (public.is_member(household_id));

create policy "Members remove their Households' Categories"
on public.categories for delete to authenticated
using (public.is_member(household_id));

revoke all on public.categories from anon;
revoke update on public.categories from authenticated;
grant update (name, important, when_not_done, alert_offsets) on public.categories to authenticated;

/* ---------- Reminders: their own Category, and their own changes ---------- */

alter table public.reminders
  add column custom_category_id uuid references public.categories (id) on delete restrict,
  add column alert_offsets jsonb
    check (alert_offsets is null or (jsonb_typeof(alert_offsets) = 'array' and jsonb_array_length(alert_offsets) <= 5)),
  add column when_not_done text check (when_not_done in ('carry', 'overdue', 'pass')),
  -- Medicines keep their safety rules: an Alert at each dose, Missed and never carried over (D-031).
  add constraint reminders_medicine_rules_fixed check (
    category <> 'medicine' or (custom_category_id is null and alert_offsets is null and when_not_done is null)
  );

create index reminders_custom_category_idx on public.reminders (custom_category_id);

grant update (custom_category_id, alert_offsets, when_not_done) on public.reminders to authenticated;

-- A Reminder's own Category has to be one of its Household's.
create function public.check_reminder_category()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.custom_category_id is not null and not exists (
    select 1 from public.categories c where c.id = new.custom_category_id and c.household_id = new.household_id
  ) then
    raise exception 'That Category belongs to another Household' using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger reminders_check_category
before insert or update of custom_category_id, household_id on public.reminders
for each row execute function public.check_reminder_category();

-- The rules in force: the Reminder's own change, else its Household Category's, else null for
-- the built-in Category's (packages/core: CATEGORY_ALERTS and CATEGORIES). Runs with the
-- reader's rights, so the visibility rules apply as on reminders itself.
create view public.reminders_with_rules
with (security_invoker = true)
as
select
  r.*,
  coalesce(r.when_not_done, c.when_not_done) as rule_when_not_done,
  coalesce(r.alert_offsets, c.alert_offsets) as rule_alerts,
  c.name as category_name
from public.reminders r
left join public.categories c on c.id = r.custom_category_id;

revoke all on public.reminders_with_rules from anon;
grant select on public.reminders_with_rules to authenticated;

/* ---------- Removing a Category that's in use ---------- */

-- How many Reminders use a Category, including Private ones the asker can't see (only the
-- number, never what they are), so removing it can ask where they should go.
create function public.category_uses(p_category uuid)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select count(*)::integer from public.reminders r
  join public.categories c on c.id = r.custom_category_id
  where c.id = p_category and public.is_member(c.household_id);
$$;

-- Moves every Reminder in a Category (Private ones too, which only changes their Category) to
-- a built-in Category or another of the Household's, then removes it. Returns how many moved.
create function public.remove_category(p_category uuid, p_move_to text default 'todo', p_move_to_custom uuid default null)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_household uuid;
  v_moved integer;
begin
  select household_id into v_household from public.categories where id = p_category;
  if v_household is null or not public.is_member(v_household) then
    raise exception 'That Category isn''t in your Households' using errcode = '42501';
  end if;
  if p_move_to_custom is not null then
    if p_move_to_custom = p_category or not exists (select 1 from public.categories where id = p_move_to_custom and household_id = v_household) then
      raise exception 'Pick a Category in the same Household' using errcode = '22023';
    end if;
  elsif p_move_to is null or p_move_to not in ('bill', 'appointment', 'servicing', 'warranty', 'renewal', 'chore', 'todo') then
    raise exception 'Pick a Category to move its Reminders to' using errcode = '22023';
  end if;

  update public.reminders
  set category = case when p_move_to_custom is null then p_move_to else 'todo' end,
      custom_category_id = p_move_to_custom
  where custom_category_id = p_category;
  get diagnostics v_moved = row_count;

  delete from public.categories where id = p_category;
  return v_moved;
end;
$$;

revoke execute on function public.category_uses(uuid) from public, anon;
revoke execute on function public.remove_category(uuid, text, uuid) from public, anon;
grant execute on function public.category_uses(uuid) to authenticated;
grant execute on function public.remove_category(uuid, text, uuid) to authenticated;
