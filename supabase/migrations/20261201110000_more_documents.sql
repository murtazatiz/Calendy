-- AI reads more kinds of Document (issue #22, D-023).
--   * Bills and Renewals can say how much they cost.
--   * A service receipt is recorded as Done on the day of the service, not the day it's approved.
--   * Approving a Suggestion saves everything in one step: a new Item or details added to the
--     right existing one, its Reminders (updating a warranty or renewal it already has, and
--     moving its servicing on), and the bill filed with it. If anything fails, nothing is kept.

/* ---------- Amounts ---------- */

alter table public.reminders
  add column amount numeric(12, 2) check (amount >= 0),
  add column currency text check (currency ~ '^[A-Z]{3}$'),
  add constraint reminders_amount_has_currency check ((amount is null) = (currency is null));

comment on column public.reminders.amount is 'What a Bill or Renewal costs, in currency (rupees unless said otherwise).';

grant update (amount, currency) on public.reminders to authenticated;

/* ---------- History can say when something was really done ---------- */

grant insert (at) on public.reminder_history to authenticated;

drop policy "People record history for Reminders they can see, in their own name" on public.reminder_history;
create policy "People record history for Reminders they can see, in their own name, not in the future"
on public.reminder_history for insert
to authenticated
with check (
  by = (select auth.uid())
  and at <= now() + interval '1 day'
  and exists (select 1 from public.reminders r where r.id = reminder_id)
);

/* ---------- Filing a Suggestion's file with something the person can see ---------- */

-- Widened from #21: a warranty card or receipt can be filed with a Shared Item someone else added.
create or replace function public.approve_suggestion(p_suggestion uuid, p_item uuid default null, p_reminder uuid default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_document uuid;
  v_household uuid;
  v_me uuid := (select auth.uid());
begin
  select document_id into v_document
  from public.suggestions
  where id = p_suggestion and created_by = v_me and status <> 'approved'
  for update;
  if not found then
    raise exception 'That Suggestion isn''t waiting for you' using errcode = '42501';
  end if;

  if p_item is not null then
    select household_id into v_household from public.items
    where id = p_item and public.is_member(household_id) and (not is_private or created_by = v_me);
  elsif p_reminder is not null then
    select household_id into v_household from public.reminders
    where id = p_reminder and public.is_member(household_id) and (not is_private or created_by = v_me or assignee_id = v_me);
  end if;
  if v_household is null then
    raise exception 'File it with something you can see' using errcode = '42501';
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

/* ---------- Approving, in one step ---------- */

-- p_item: null, {"id": "..."} plus optional "warranty_until" and "policy_number" for an Item
-- already in My Stuff, or a new Item's columns. p_reminders: [{"role", "serviced_on", "value"}],
-- each value a Reminder's columns (packages/core: approvalPlan). Runs with the caller's own
-- rights, so every access rule applies; returns the Item's id.
create function public.save_suggestion(p_suggestion uuid, p_household uuid, p_item jsonb, p_reminders jsonb)
returns uuid
language plpgsql
set search_path = ''
as $$
declare
  v_item uuid;
  v_first uuid;
  v_reminder uuid;
  v_due date;
  v_zone text;
  r jsonb;
  v jsonb;
  v_role text;
begin
  if p_item is not null and p_item ? 'id' then
    v_item := (p_item ->> 'id')::uuid;
    update public.items
    set warranty_until = coalesce((p_item ->> 'warranty_until')::date, warranty_until),
        policy_number = coalesce(policy_number, nullif(p_item ->> 'policy_number', ''))
    where id = v_item and household_id = p_household;
    if not found then
      raise exception 'That Item isn''t in this Household any more' using errcode = '42501';
    end if;
  elsif p_item is not null then
    insert into public.items (household_id, name, kind, brand, model, purchase_date, warranty_until, policy_number, notes, is_private)
    values (
      p_household,
      p_item ->> 'name',
      p_item ->> 'kind',
      p_item ->> 'brand',
      p_item ->> 'model',
      (p_item ->> 'purchase_date')::date,
      (p_item ->> 'warranty_until')::date,
      p_item ->> 'policy_number',
      p_item ->> 'notes',
      coalesce((p_item ->> 'is_private')::boolean, false)
    )
    returning id into v_item;
  end if;

  select time_zone into v_zone from public.profiles where id = (select auth.uid());

  for r in select * from jsonb_array_elements(coalesce(p_reminders, '[]'::jsonb)) loop
    v := r -> 'value';
    v_role := r ->> 'role';
    v_reminder := null;

    -- An Item keeps one warranty or renewal Reminder: a newer card or policy moves its date.
    if v_item is not null and v_role in ('warranty', 'renewal') then
      select id into v_reminder from public.reminders
      where item_id = v_item and category = v ->> 'category' and done_at is null and repeat_kind is null
      order by due_date nulls last
      limit 1;
      if v_reminder is not null then
        update public.reminders
        set due_date = (v ->> 'due_date')::date,
            amount = coalesce((v ->> 'amount')::numeric, amount),
            currency = case when v ->> 'amount' is null then currency else v ->> 'currency' end
        where id = v_reminder;
      end if;
    end if;

    -- A service receipt moves the Item's servicing on, if it has one.
    if v_item is not null and v_role = 'service' and r ->> 'serviced_on' is not null then
      select id, due_date into v_reminder, v_due from public.reminders
      where item_id = v_item and category = 'servicing' and repeat_kind is not null
      order by due_date
      limit 1;
    end if;

    if v_reminder is null then
      insert into public.reminders (
        household_id, item_id, assignee_id, is_private, title, notes, category, important,
        due_date, due_time, repeat_kind, repeat_every, repeat_unit, amount, currency
      )
      values (
        p_household,
        v_item,
        (v ->> 'assignee_id')::uuid,
        coalesce((v ->> 'is_private')::boolean, false),
        v ->> 'title',
        v ->> 'notes',
        v ->> 'category',
        coalesce((v ->> 'important')::boolean, false),
        (v ->> 'due_date')::date,
        (v ->> 'due_time')::time,
        v ->> 'repeat_kind',
        (v ->> 'repeat_every')::smallint,
        v ->> 'repeat_unit',
        (v ->> 'amount')::numeric,
        v ->> 'currency'
      )
      returning id into v_reminder;
      v_due := (r ->> 'serviced_on')::date;
    end if;

    -- Done on the day of the service (noon where the person is), then on to the next one.
    if v_role = 'service' and r ->> 'serviced_on' is not null then
      insert into public.reminder_history (reminder_id, due_date, outcome, at)
      values (
        v_reminder,
        v_due,
        'done',
        ((r ->> 'serviced_on')::date + time '12:00') at time zone coalesce(v_zone, 'Asia/Kolkata')
      )
      on conflict on constraint reminder_history_one_per_occurrence do nothing;
      update public.reminders set due_date = (v ->> 'due_date')::date where id = v_reminder;
    end if;

    v_first := coalesce(v_first, v_reminder);
  end loop;

  perform public.approve_suggestion(p_suggestion, v_item, case when v_item is null then v_first end);
  return v_item;
end;
$$;

revoke execute on function public.save_suggestion(uuid, uuid, jsonb, jsonb) from public, anon;
grant execute on function public.save_suggestion(uuid, uuid, jsonb, jsonb) to authenticated;
