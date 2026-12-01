-- AI reads prescriptions into medicines (issue #23, D-023, D-031, D-042).
-- Approving a prescription's Suggestion saves each medicine as a medicine Reminder, with its
-- dose, times of day, Course and (when it starts today) the doses still to come: the same
-- columns the medicine form saves (issues #16 and #17). Otherwise save_suggestion is as in #22.

create or replace function public.save_suggestion(p_suggestion uuid, p_household uuid, p_item jsonb, p_reminders jsonb)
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
        due_date, due_time, repeat_kind, repeat_every, repeat_unit, amount, currency,
        dose, dose_times, stock, repeat_until, first_dose_after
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
        v ->> 'currency',
        v ->> 'dose',
        case when jsonb_typeof(v -> 'dose_times') = 'array'
          then (select array_agg(t::time order by t) from jsonb_array_elements_text(v -> 'dose_times') t)
        end,
        (v ->> 'stock')::integer,
        (v ->> 'repeat_until')::date,
        (v ->> 'first_dose_after')::time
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

