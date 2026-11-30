-- Medicines (issues #16 and #17, D-031, D-042): a dose, several times a day, an optional
-- Course (the last day it repeats) and optional Stock (doses left), which counts down by one
-- each time a dose is marked Done and back up if that's undone. Skipped or Missed doses don't count.

alter table public.reminders
  add column dose text check (char_length(dose) <= 80),
  add column dose_times time[] check (dose_times is null or cardinality(dose_times) between 1 and 6),
  add column stock integer check (stock >= 0),
  add column stock_set_at timestamptz,
  add column repeat_until date;

grant update (dose, dose_times, stock, repeat_until) on public.reminders to authenticated;

-- Stock typed in by a person marks a refill (each refill gets its own reorder Alert); a one-off
-- medicine counts its own Done.
create function public.track_stock()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    if new.stock is not null then new.stock_set_at := now(); end if;
    return new;
  end if;
  if new.stock is distinct from old.stock then
    if coalesce(current_setting('calendy.counting_stock', true), '') <> 'on' then
      new.stock_set_at := now();
    end if;
  elsif new.repeat_kind is null and new.stock is not null then
    if old.done_at is null and new.done_at is not null then
      new.stock := greatest(new.stock - 1, 0);
    elsif old.done_at is not null and new.done_at is null then
      new.stock := new.stock + 1;
    end if;
  end if;
  return new;
end;
$$;

create trigger reminders_track_stock
before insert or update on public.reminders
for each row execute function public.track_stock();

-- A repeating medicine counts down when a dose is recorded Done, and back up when undone.
create function public.count_stock()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform set_config('calendy.counting_stock', 'on', true);
  if tg_op = 'INSERT' and new.outcome = 'done' then
    update public.reminders set stock = greatest(stock - 1, 0) where id = new.reminder_id and stock is not null;
  elsif tg_op = 'DELETE' and old.outcome = 'done' then
    update public.reminders set stock = stock + 1 where id = old.reminder_id and stock is not null;
  end if;
  perform set_config('calendy.counting_stock', 'off', true);
  return null;
end;
$$;

create trigger reminder_history_count_stock
after insert or delete on public.reminder_history
for each row execute function public.count_stock();
