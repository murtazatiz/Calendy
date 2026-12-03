"use client";

import {
  ALERT_CHOICES,
  type AlertOffset,
  CATEGORIES,
  CATEGORY_ALERTS,
  category,
  type ChosenWhenNotDone,
  CUSTOM_BASE,
  type CustomCategory,
  describeAlerts,
  isCategory,
  offsetKey,
  WHEN_NOT_DONE_CHOICES,
  type CategoryId,
  checkDraft,
  daysBetween,
  DOSE_TIMES_MAX,
  defaultRepeatKind,
  describeRepeat,
  deviceTimeZone,
  type HistoryEntry,
  formatDayHeading,
  formatTime,
  isoDate,
  localDateIn,
  newDraft,
  type Occurrence,
  REPEAT_UNITS,
  type ReminderDraft,
  reminderStatus,
  shownName,
  SNOOZE_CHOICES,
  type SnoozeChoice,
  TITLE_MAX,
  TODAY_GROUP_LABELS,
  amountText,
  currencySymbol,
  takesAmount,
} from "@calendy/core";
import { type FormEvent, type ReactNode, useEffect, useId, useRef, useState, useTransition } from "react";
import { fieldClass } from "@/components/auth-shell";
import { Button } from "@/components/button";
import type { Household } from "@/features/households/queries";
import { reminderDocuments } from "@/features/items/actions";
import { DocumentList } from "@/features/items/document-list";
import type { DocumentInfo } from "@/features/items/queries";
import { deleteReminder, resolveOne, saveReminder, snoozeAlert } from "./actions";
import { RepeatHistory } from "./repeat-history";
import type { Reminder } from "./queries";

const LAST_HOUSEHOLD = "calendy.lastHousehold";

/** New Reminders go into the Household used last (D-070), remembered on this device. */
export function lastHousehold(households: Household[]): string {
  try {
    const saved = localStorage.getItem(LAST_HOUSEHOLD);
    if (saved && households.some((h) => h.id === saved)) return saved;
  } catch {
    // Storage can be blocked (private windows); the first Household will do.
  }
  return households[0].id;
}

export function rememberHousehold(id: string) {
  try {
    localStorage.setItem(LAST_HOUSEHOLD, id);
  } catch {
    // Not worth troubling anyone about.
  }
}

/** "2026-12-05" as the parts formatDayHeading reads. */
function dateParts(iso: string) {
  const [year, month, day] = iso.split("-").map(Number);
  return { year, month, day, weekday: new Date(Date.UTC(year, month - 1, day)).getUTCDay() };
}

function draftFrom(reminder: Reminder, occurrence: Occurrence<Reminder> | null): ReminderDraft {
  const fresh = newDraft(reminder.householdId, reminder.createdBy ?? "", reminder.category);
  return {
    title: reminder.title,
    category: reminder.category,
    important: reminder.important,
    dueDate: occurrence?.dueDate ?? reminder.dueDate ?? "",
    dueTime: reminder.dueTime?.slice(0, 5) ?? "",
    notes: reminder.notes ?? "",
    householdId: reminder.householdId,
    assigneeId: reminder.assigneeId ?? reminder.createdBy ?? "",
    isPrivate: reminder.isPrivate,
    repeats: reminder.repeat !== null,
    repeatEvery: reminder.repeat?.every ?? fresh.repeatEvery,
    repeatUnit: reminder.repeat?.unit ?? fresh.repeatUnit,
    repeatKind: reminder.repeat?.kind ?? fresh.repeatKind,
    dose: reminder.dose ?? "",
    doseTimes: reminder.doseTimes ?? [reminder.dueTime?.slice(0, 5) ?? fresh.doseTimes[0]],
    stock: reminder.stock === null ? "" : String(reminder.stock),
    // Counted from the day being looked at, so saving keeps the same last day.
    courseDays: reminder.repeatUntil
      ? String(Math.max(1, daysBetween(occurrence?.dueDate ?? reminder.dueDate ?? reminder.repeatUntil, reminder.repeatUntil) + 1))
      : "",
    amount: amountText(reminder.amount),
    currency: reminder.currency ?? "INR",
    customCategoryId: reminder.customCategoryId,
    alertsOverride: reminder.alertsOverride,
    whenNotDoneOverride: reminder.whenNotDoneOverride,
  };
}

/** Whether two drafts repeat the same way (so "just this one" still makes sense). */
const sameRepeat = (a: ReminderDraft, b: ReminderDraft) =>
  a.repeats === b.repeats &&
  a.repeatEvery === b.repeatEvery &&
  a.repeatUnit === b.repeatUnit &&
  a.repeatKind === b.repeatKind &&
  a.doseTimes.join() === b.doseTimes.join() &&
  a.courseDays === b.courseDays &&
  a.stock === b.stock;

/** Add or change a Reminder, in a sheet over Today. */
export function ReminderEditor({
  reminder,
  occurrence,
  history,
  households,
  personId,
  defaultHouseholdId,
  defaultDate,
  preset,
  onClose,
  onSaved,
  onDeleted,
}: {
  reminder: Reminder | null;
  /** For a repeating Reminder, the occurrence that was tapped. */
  occurrence: Occurrence<Reminder> | null;
  history: HistoryEntry[];
  households: Household[];
  personId: string;
  defaultHouseholdId: string;
  /** A date to start a new Reminder on, e.g. the day picked on the Calendar. */
  defaultDate?: string;
  /** Starting values for a new Reminder, e.g. linked to an Item. */
  preset?: Partial<ReminderDraft>;
  onClose: () => void;
  onSaved: (householdId: string, message: string) => void;
  onDeleted: (reminder: Reminder) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const ids = useId();
  const [original] = useState<ReminderDraft | null>(() => (reminder ? draftFrom(reminder, occurrence) : null));
  const [draft, setDraft] = useState<ReminderDraft>(
    () =>
      original ?? {
        ...newDraft(defaultHouseholdId, personId, (preset?.category as CategoryId | undefined) ?? "todo"),
        dueDate: defaultDate ?? "",
        ...preset,
      },
  );
  // Asking "just this one, or all future ones?" for a repeating Reminder (issue #9).
  const [askScope, setAskScope] = useState(false);
  const [kindSet, setKindSet] = useState(reminder !== null);
  // Important follows the Category's default until the person sets it themselves (D-047).
  const [importantSet, setImportantSet] = useState(
    () =>
      reminder !== null &&
      reminder.important !== (households.flatMap((h) => h.categories).find((c) => c.id === reminder.customCategoryId)?.important ?? category(reminder.category).important),
  );
  const [problem, setProblem] = useState<{ message: string; field?: keyof ReminderDraft } | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    const el = dialog.current;
    if (el && !el.open) el.showModal();
  }, []);

  const household = households.find((h) => h.id === draft.householdId) ?? households[0];
  const canSetPrivacy = !reminder || reminder.createdBy === personId;
  const update = (patch: Partial<ReminderDraft>) => setDraft((d) => ({ ...d, ...patch }));

  function pickCategory(id: CategoryId) {
    update({
      category: id,
      customCategoryId: null,
      ...(importantSet ? {} : { important: category(id).important }),
      ...(kindSet ? {} : { repeatKind: defaultRepeatKind(id) }),
      // A new medicine starts as a daily repeat from today (issue #16).
      ...(id === "medicine" && !reminder ? { repeats: true, repeatEvery: 1, repeatUnit: "day", dueDate: draft.dueDate || today } : {}),
    });
  }

  /** One of the Household's own Categories (issue #26): To-do underneath, with its own defaults. */
  function pickCustom(c: CustomCategory) {
    update({
      category: CUSTOM_BASE,
      customCategoryId: c.id,
      ...(importantSet ? {} : { important: c.important }),
      ...(kindSet ? {} : { repeatKind: defaultRepeatKind(CUSTOM_BASE) }),
    });
  }

  const medicine = draft.category === "medicine";

  const zone = deviceTimeZone();
  const openOccurrence = reminder?.repeat && occurrence && !occurrence.doneAt ? occurrence : null;
  // Which dose, for a medicine taken several times a day.
  const doseTime = reminder?.doseTimes && openOccurrence ? openOccurrence.dueTime : null;

  function finish(message: string, householdId = draft.householdId) {
    onSaved(householdId, message);
  }

  function skip() {
    if (!reminder || !openOccurrence?.dueDate) return;
    const date = openOccurrence.dueDate;
    startTransition(async () => {
      const outcome = await resolveOne(reminder.id, date, "skipped", zone, null, doseTime);
      if (!outcome.ok) setProblem(outcome);
      else finish(`Skipped this time: ${reminder.title}`);
    });
  }

  function snooze(choice: SnoozeChoice) {
    if (!reminder) return;
    startTransition(async () => {
      const outcome = await snoozeAlert(reminder.id, openOccurrence?.dueDate ?? null, choice, zone);
      if (!outcome.ok) setProblem(outcome);
      else finish(`${outcome.message ?? "Snoozed"}: ${reminder.title}`);
    });
  }

  function saveScoped(scope: "one" | "all") {
    if (!reminder || !openOccurrence?.dueDate) return;
    const date = openOccurrence.dueDate;
    startTransition(async () => {
      const outcome =
        scope === "one"
          ? await resolveOne(reminder.id, date, "moved", zone, draft, doseTime)
          : await saveReminder(reminder.id, draft, date);
      if (!outcome.ok) {
        setAskScope(false);
        setProblem(outcome);
      } else finish(scope === "one" ? `Changed just this one: ${draft.title.trim()}` : `Saved: ${draft.title.trim()}`);
    });
  }

  function pickHousehold(id: string) {
    const next = households.find((h) => h.id === id);
    const stillThere = next?.members.some((m) => m.id === draft.assigneeId);
    // Each Household has its own Categories: one from the old Household doesn't come along.
    const keepsCategory = next?.categories.some((c) => c.id === draft.customCategoryId);
    update({ householdId: id, assigneeId: stillThere ? draft.assigneeId : personId, ...(keepsCategory ? {} : { customCategoryId: null }) });
  }

  const today = isoDate(localDateIn(new Date(), deviceTimeZone()));
  const tomorrow = (() => {
    const [y, m, d] = today.split("-").map(Number);
    const t = new Date(Date.UTC(y, m - 1, d + 1));
    return isoDate({ year: t.getUTCFullYear(), month: t.getUTCMonth() + 1, day: t.getUTCDate() });
  })();

  function submit(event: FormEvent) {
    event.preventDefault();
    const checked = checkDraft(draft);
    if (!checked.ok) {
      setProblem(checked);
      document.getElementById(`${ids}-${checked.field}`)?.focus();
      return;
    }
    setProblem(null);
    if (openOccurrence && original && sameRepeat(original, draft)) {
      setAskScope(true);
      return;
    }
    startTransition(async () => {
      // A new medicine starting today owes only the doses still to come (issue #16).
      const startsNow =
        !reminder && medicine && draft.repeats && draft.dueDate === today
          ? new Intl.DateTimeFormat("en-GB", { timeZone: zone, hourCycle: "h23", hour: "2-digit", minute: "2-digit" }).format(new Date())
          : "";
      const outcome = await saveReminder(
        reminder?.id ?? null,
        startsNow ? { ...draft, firstDoseAfter: startsNow } : draft,
        openOccurrence?.dueDate ?? occurrence?.dueDate ?? null,
      );
      if (!outcome.ok) {
        setProblem(outcome);
        return;
      }
      const v = checked.value;
      const status = reminderStatus(
        {
          category: v.category,
          important: v.important,
          whenNotDone: v.when_not_done ?? household?.categories.find((c) => c.id === v.custom_category_id)?.whenNotDone ?? null,
          dueDate: v.due_date,
          dueTime: v.due_time,
          doneAt: reminder?.doneAt ?? null,
        },
        new Date(),
        deviceTimeZone(),
      );
      const where = status.group ? `in ${TODAY_GROUP_LABELS[status.group]}` : "in its history";
      onSaved(v.household_id, reminder ? `Saved: ${v.title}` : `Added ${where}: ${v.title}`);
    });
  }

  function remove() {
    if (!reminder) return;
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    startTransition(async () => {
      const outcome = await deleteReminder(reminder.id);
      if (!outcome.ok) setProblem(outcome);
      else onDeleted(reminder);
    });
  }

  const error = (field: keyof ReminderDraft) =>
    problem?.field === field ? (
      <p role="alert" className="text-sm text-danger">
        {problem.message}
      </p>
    ) : null;

  const doneBy = reminder?.doneBy ? household.members.find((m) => m.id === reminder.doneBy) : undefined;

  return (
    <dialog
      ref={dialog}
      aria-labelledby={`${ids}-heading`}
      onClose={onClose}
      onClick={(e) => e.target === e.currentTarget && dialog.current?.close()}
      className="sheet mx-0 mt-auto mb-0 max-h-[92dvh] w-full max-w-none overflow-y-auto rounded-t-[28px] bg-surface p-0 text-ink shadow-[0_-20px_60px_-30px_rgb(15_26_21/0.6)] sm:m-auto sm:max-w-lg sm:rounded-[28px]"
    >
      <form onSubmit={submit} noValidate className="flex flex-col gap-5 px-5 pt-5 sm:px-7 sm:pt-6">
        <div className="flex items-center justify-between gap-4">
          <h2 id={`${ids}-heading`} className="font-display text-[1.9rem] leading-tight font-semibold">
            {reminder ? "Edit Reminder" : "New Reminder"}
          </h2>
          <button
            type="button"
            onClick={() => dialog.current?.close()}
            className="grid size-10 place-items-center rounded-full text-muted hover:bg-sage hover:text-ink"
            aria-label="Close"
          >
            <svg viewBox="0 0 16 16" aria-hidden="true" className="size-4" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round">
              <path d="M4 4l8 8M12 4l-8 8" />
            </svg>
          </button>
        </div>

        {reminder?.doneAt ? (
          <p className="-mt-2 rounded-xl bg-sage px-3 py-2 text-sm">
            Marked Done
            {doneBy ? ` by ${doneBy.id === personId ? "you" : shownName(doneBy)}` : ""} at{" "}
            {new Date(reminder.doneAt).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" })}.
          </p>
        ) : null}

        {reminder && reminder.dueDate && !reminder.doneAt && (!reminder.repeat || openOccurrence) ? (
          <div role="group" aria-label="Snooze its Alert" className="-mt-1 flex flex-wrap items-center gap-2">
            <span className="text-sm font-semibold text-muted">Snooze:</span>
            {SNOOZE_CHOICES.map((choice) => (
              <button
                key={choice.id}
                type="button"
                disabled={pending}
                onClick={() => snooze(choice.id)}
                className="rounded-full bg-sage/70 px-3 py-1 text-sm font-semibold text-ink hover:bg-sage disabled:opacity-60"
              >
                {choice.label}
              </button>
            ))}
          </div>
        ) : null}

        <div className="flex flex-col gap-1.5">
          <label htmlFor={`${ids}-title`} className="text-sm font-semibold">
            What is it?
          </label>
          <input
            id={`${ids}-title`}
            className={fieldClass}
            value={draft.title}
            maxLength={TITLE_MAX}
            placeholder="e.g. Pay the electricity bill"
            onChange={(e) => update({ title: e.target.value })}
            autoFocus={!reminder}
            aria-invalid={problem?.field === "title" || undefined}
          />
          {error("title")}
        </div>

        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 text-sm font-semibold">Category</legend>
          <div className="flex flex-wrap gap-2">
            {CATEGORIES.map((c) => (
              <label key={c.id} className="cursor-pointer">
                <input
                  type="radio"
                  name="category"
                  value={c.id}
                  checked={draft.category === c.id && !draft.customCategoryId}
                  onChange={() => pickCategory(c.id)}
                  className="peer sr-only"
                />
                <span className="inline-block rounded-full border border-line-strong px-3.5 py-1.5 text-sm font-semibold transition-colors peer-checked:border-accent peer-checked:bg-accent peer-checked:text-on-accent peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent hover:bg-sage peer-checked:hover:bg-accent">
                  {c.label}
                </span>
              </label>
            ))}
            {household.categories.map((c) => (
              <label key={c.id} className="cursor-pointer">
                <input
                  type="radio"
                  name="category"
                  value={`custom:${c.id}`}
                  checked={draft.customCategoryId === c.id}
                  onChange={() => pickCustom(c)}
                  className="peer sr-only"
                />
                <span className="inline-block rounded-full border border-dashed border-line-strong px-3.5 py-1.5 text-sm font-semibold transition-colors peer-checked:border-solid peer-checked:border-accent peer-checked:bg-accent peer-checked:text-on-accent peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent hover:bg-sage peer-checked:hover:bg-accent">
                  {c.name}
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 text-sm font-semibold">When</legend>
          <div className="flex flex-wrap gap-2">
            <Quick active={draft.dueDate === today} onClick={() => update({ dueDate: today })}>
              Today
            </Quick>
            <Quick active={draft.dueDate === tomorrow} onClick={() => update({ dueDate: tomorrow })}>
              Tomorrow
            </Quick>
            <Quick active={!draft.dueDate} onClick={() => update({ dueDate: "", dueTime: "" })}>
              No date
            </Quick>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1.5">
              <label htmlFor={`${ids}-dueDate`} className="text-sm text-muted">
                Date
              </label>
              <input
                id={`${ids}-dueDate`}
                type="date"
                className={fieldClass}
                value={draft.dueDate}
                onChange={(e) => update(e.target.value ? { dueDate: e.target.value } : { dueDate: "", dueTime: "" })}
              />
            </div>
            <div className={`flex flex-col gap-1.5 ${medicine && draft.repeats ? "hidden" : ""}`}>
              <label htmlFor={`${ids}-dueTime`} className="text-sm text-muted">
                Time <span className="font-normal">(optional)</span>
              </label>
              <input
                id={`${ids}-dueTime`}
                type="time"
                className={`${fieldClass} disabled:opacity-50`}
                value={draft.dueTime}
                disabled={!draft.dueDate}
                onChange={(e) => update({ dueTime: e.target.value })}
              />
            </div>
          </div>
          {draft.dueDate && /^\d{4}-\d{2}-\d{2}$/.test(draft.dueDate) ? (
            <p className="text-sm text-muted" data-testid="date-in-words">
              {formatDayHeading(dateParts(draft.dueDate))}
              {draft.dueTime ? `, ${formatTime(draft.dueTime)}` : ""}
            </p>
          ) : null}
          {error("dueDate")}
          {error("dueTime")}
        </fieldset>

        {takesAmount(draft.category) ? (
          <div className="flex flex-col gap-1.5">
            <label htmlFor={`${ids}-amount`} className="text-sm font-semibold">
              Amount <span className="font-normal text-muted">(optional)</span>
            </label>
            <div className="relative">
              <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-4 flex items-center text-muted">
                {currencySymbol(draft.currency ?? "INR")}
              </span>
              <input
                id={`${ids}-amount`}
                inputMode="decimal"
                className={`${fieldClass} pl-9`}
                value={draft.amount ?? ""}
                placeholder="2340"
                onChange={(e) => update({ amount: e.target.value })}
              />
            </div>
            {error("amount")}
          </div>
        ) : null}

        {medicine ? (
          <MedicineFields
            ids={ids}
            draft={draft}
            update={update}
            error={error}
            stockLeft={reminder?.stock ?? null}
          />
        ) : null}

        <div className={`flex flex-col gap-3 ${medicine ? "hidden" : ""}`}>
          <Switch
            id={`${ids}-repeats`}
            label="Repeats"
            hint={draft.repeats ? describeRepeat({ kind: "fixed", every: draft.repeatEvery || 1, unit: unitOf(draft) }) : "For bills, medicines, servicing and chores that come back."}
            checked={draft.repeats}
            onChange={(repeats) => update(repeats && !draft.dueDate ? { repeats, dueDate: today } : { repeats })}
          />
          {draft.repeats ? (
            <fieldset className="flex flex-col gap-3 rounded-xl bg-sage/50 p-3">
              <legend className="sr-only">How it repeats</legend>
              <div className="flex items-center gap-2">
                <label htmlFor={`${ids}-repeatEvery`} className="text-sm font-semibold">
                  Every
                </label>
                <input
                  id={`${ids}-repeatEvery`}
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={999}
                  className={`${fieldClass.replace("w-full", "")} h-11 w-20 shrink-0 px-3`}
                  value={Number.isFinite(draft.repeatEvery) ? draft.repeatEvery : ""}
                  onChange={(e) => update({ repeatEvery: e.target.valueAsNumber })}
                />
                <label htmlFor={`${ids}-repeatUnit`} className="sr-only">
                  Unit
                </label>
                <select
                  id={`${ids}-repeatUnit`}
                  className={`${fieldClass.replace("w-full", "")} h-11 min-w-0 flex-1 appearance-auto px-3`}
                  value={draft.repeatUnit}
                  onChange={(e) => update({ repeatUnit: e.target.value })}
                >
                  {REPEAT_UNITS.map((u) => (
                    <option key={u} value={u}>
                      {draft.repeatEvery === 1 ? u : `${u}s`}
                    </option>
                  ))}
                </select>
              </div>
              <div role="radiogroup" aria-label="The next date comes from" className="flex flex-col gap-2">
                {(
                  [
                    ["fixed", "The calendar", "e.g. the 15th of every month, whatever happened last time"],
                    ["rolling", "When it was last done", "e.g. 6 months after the last AC service"],
                  ] as const
                ).map(([kind, title, example]) => (
                  <label key={kind} className="flex cursor-pointer items-start gap-2.5">
                    <input
                      type="radio"
                      name="repeatKind"
                      value={kind}
                      checked={draft.repeatKind === kind}
                      onChange={() => {
                        setKindSet(true);
                        update({ repeatKind: kind });
                      }}
                      className="mt-1 size-4 accent-(--accent)"
                    />
                    <span className="text-sm leading-snug">
                      <span className="font-semibold">{title}</span>
                      <span className="block text-muted">{example}</span>
                    </span>
                  </label>
                ))}
              </div>
              {error("repeatEvery")}
              {error("repeatUnit")}
            </fieldset>
          ) : null}
        </div>

        <Switch
          id={`${ids}-important`}
          label="Important"
          hint="Turns red when it’s late, so it stands out."
          checked={draft.important}
          onChange={(important) => {
            setImportantSet(true);
            update({ important });
          }}
        />

        {medicine ? null : <RulesFields draft={draft} customCategory={household.categories.find((c) => c.id === draft.customCategoryId)} update={update} />}

        {households.length > 1 ? (
          <Select id={`${ids}-householdId`} label="Household" value={draft.householdId} onChange={pickHousehold}>
            {households.map((h) => (
              <option key={h.id} value={h.id}>
                {h.name}
              </option>
            ))}
          </Select>
        ) : null}

        {household.members.length > 1 ? (
          <Select id={`${ids}-assigneeId`} label="Who’s it for?" value={draft.assigneeId} onChange={(assigneeId) => update({ assigneeId })}>
            {household.members.map((m) => (
              <option key={m.id} value={m.id}>
                {m.id === personId ? `Me (${m.name})` : m.label ? `${m.label} (${m.name})` : m.name}
              </option>
            ))}
          </Select>
        ) : null}

        {canSetPrivacy ? (
          <Switch
            id={`${ids}-isPrivate`}
            label="Private"
            hint={
              household.members.length > 1
                ? "Only you and the person it’s for can see it."
                : "Only you can see it, even after others join."
            }
            checked={draft.isPrivate}
            onChange={(isPrivate) => update({ isPrivate })}
          />
        ) : null}

        <div className="flex flex-col gap-1.5">
          <label htmlFor={`${ids}-notes`} className="text-sm font-semibold">
            Notes <span className="font-normal text-muted">(optional)</span>
          </label>
          <textarea
            id={`${ids}-notes`}
            rows={2}
            className={`${fieldClass} h-auto min-h-20 py-3`}
            value={draft.notes}
            onChange={(e) => update({ notes: e.target.value })}
          />
          {error("notes")}
        </div>

        {reminder?.repeat ? <RepeatHistory reminder={reminder} recent={history} people={household.members} personId={personId} /> : null}

        {reminder ? <ReminderFiles reminder={reminder} personId={personId} /> : null}

        {problem && !["title", "dueDate", "dueTime", "notes", "repeatEvery", "repeatUnit", "doseTimes", "stock", "courseDays"].includes(problem.field ?? "") ? (
          <p role="alert" className="text-sm text-danger">
            {problem.message}
          </p>
        ) : null}

        {askScope && openOccurrence?.dueDate ? (
          <div
            role="group"
            aria-labelledby={`${ids}-scope`}
            className="sticky bottom-0 -mx-5 flex flex-col gap-3 border-t border-line bg-surface px-5 pt-4 pb-[max(16px,env(safe-area-inset-bottom))] sm:-mx-7 sm:px-7"
          >
            <p id={`${ids}-scope`} className="font-semibold">
              Change just {formatDayHeading(dateParts(openOccurrence.dueDate))}, or this and all future ones?
            </p>
            <div className="flex flex-wrap gap-2">
              <Button type="button" label="Just this one" busy={pending} onClick={() => saveScoped("one")} />
              <Button type="button" label="This and all future ones" variant="quiet" disabled={pending} onClick={() => saveScoped("all")} />
              <Button type="button" label="Back" variant="quiet" disabled={pending} onClick={() => setAskScope(false)} className="ml-auto" />
            </div>
          </div>
        ) : (
        <div className="sticky bottom-0 -mx-5 flex flex-wrap items-center gap-2 border-t border-line bg-surface px-5 pt-3 pb-[max(16px,env(safe-area-inset-bottom))] sm:-mx-7 sm:px-7">
          {openOccurrence ? (
            <Button type="button" variant="quiet" label="Skip this time" disabled={pending} onClick={skip} />
          ) : null}
          {reminder ? (
            <button
              type="button"
              onClick={remove}
              disabled={pending}
              className={`rounded-full px-4 py-2.5 text-sm font-semibold transition-colors ${
                confirmDelete ? "bg-danger text-white" : "text-danger hover:bg-(--pill-red-bg)"
              }`}
            >
              {confirmDelete
                ? reminder.repeat
                  ? "Delete it and every repeat?"
                  : "Delete for everyone?"
                : "Delete"}
            </button>
          ) : null}
          <div className="ml-auto flex gap-2">
            <Button type="button" variant="quiet" label="Cancel" onClick={() => dialog.current?.close()} />
            <Button type="submit" label={reminder ? "Save" : "Add"} busy={pending} busyLabel="Saving…" />
          </div>
        </div>
        )}
      </form>
    </dialog>
  );
}

/** A medicine's dose, its times each day, how long it runs, and how many doses are left (D-042). */
function MedicineFields({
  ids,
  draft,
  update,
  error,
  stockLeft,
}: {
  ids: string;
  draft: ReminderDraft;
  update: (patch: Partial<ReminderDraft>) => void;
  error: (field: keyof ReminderDraft) => ReactNode;
  stockLeft: number | null;
}) {
  const setTime = (i: number, value: string) => update({ doseTimes: draft.doseTimes.map((t, j) => (j === i ? value : t)) });
  return (
    <fieldset className="flex flex-col gap-4 rounded-xl bg-sage/50 p-3">
      <legend className="sr-only">Medicine</legend>
      <div className="flex flex-col gap-1.5">
        <label htmlFor={`${ids}-dose`} className="text-sm font-semibold">
          Dose <span className="font-normal text-muted">(optional)</span>
        </label>
        <input
          id={`${ids}-dose`}
          className={fieldClass}
          value={draft.dose}
          maxLength={80}
          placeholder="e.g. 1 tablet, 5 mg"
          onChange={(e) => update({ dose: e.target.value })}
        />
      </div>

      <div className="flex flex-col gap-2">
        <p className="text-sm font-semibold" id={`${ids}-doseTimes`}>
          Times each day
        </p>
        <ul className="flex flex-col gap-2" aria-labelledby={`${ids}-doseTimes`}>
          {draft.doseTimes.map((time, i) => (
            <li key={i} className="flex items-center gap-2">
              <input
                type="time"
                aria-label={`Dose ${i + 1} time`}
                className={`${fieldClass.replace("w-full", "")} h-11 w-36 px-3`}
                value={time}
                onChange={(e) => setTime(i, e.target.value)}
              />
              {draft.doseTimes.length > 1 ? (
                <button
                  type="button"
                  onClick={() => update({ doseTimes: draft.doseTimes.filter((_, j) => j !== i) })}
                  className="rounded-full px-3 py-1.5 text-sm font-semibold text-danger hover:bg-(--pill-red-bg)"
                  aria-label={`Remove dose ${i + 1}`}
                >
                  Remove
                </button>
              ) : null}
            </li>
          ))}
        </ul>
        {draft.doseTimes.length < DOSE_TIMES_MAX ? (
          <button
            type="button"
            onClick={() => update({ doseTimes: [...draft.doseTimes, "20:00"] })}
            className="self-start rounded-full px-3 py-1.5 text-sm font-semibold text-accent hover:bg-sage"
          >
            Add another time
          </button>
        ) : null}
        {error("doseTimes")}
        <p className="text-sm text-muted">
          A dose not marked Done after 30 minutes gets a reminder; after 2 hours it’s Missed, and whoever set it up hears.
        </p>
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor={`${ids}-courseDays`} className="text-sm font-semibold">
          Course <span className="font-normal text-muted">(optional)</span>
        </label>
        <div className="flex items-center gap-2 text-sm">
          For
          <input
            id={`${ids}-courseDays`}
            type="number"
            inputMode="numeric"
            min={1}
            max={365}
            placeholder="–"
            className={`${fieldClass.replace("w-full", "")} h-11 w-24 px-3`}
            value={draft.courseDays}
            onChange={(e) => update({ courseDays: e.target.value })}
          />
          days, then it stops by itself. Leave empty if it’s ongoing.
        </div>
        {error("courseDays")}
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor={`${ids}-stock`} className="text-sm font-semibold">
          Doses left <span className="font-normal text-muted">(optional)</span>
        </label>
        <input
          id={`${ids}-stock`}
          type="number"
          inputMode="numeric"
          min={0}
          className={`${fieldClass.replace("w-full", "")} h-11 w-32 px-3`}
          value={draft.stock}
          onChange={(e) => update({ stock: e.target.value })}
        />
        <p className="text-sm text-muted">
          Each dose marked Done counts one down. You’ll get a reminder to reorder when about 5 days are left.
          {stockLeft !== null ? ` Now: ${stockLeft}.` : ""}
        </p>
        {error("stock")}
      </div>
    </fieldset>
  );
}

/** Files kept with a Reminder, e.g. the bill itself (issue #18). */
function ReminderFiles({ reminder, personId }: { reminder: Reminder; personId: string }) {
  const [docs, setDocs] = useState<DocumentInfo[] | null>(null);
  const [version, setVersion] = useState(0);
  useEffect(() => {
    let live = true;
    reminderDocuments(reminder.id).then((d) => live && setDocs(d));
    return () => {
      live = false;
    };
  }, [reminder.id, version]);
  return (
    <section aria-labelledby="reminder-files" className="flex flex-col gap-2">
      <h3 id="reminder-files" className="text-sm font-semibold">
        Files
      </h3>
      {docs ? (
        <DocumentList
          documents={docs}
          personId={personId}
          target={{ householdId: reminder.householdId, reminderId: reminder.id }}
          onChange={() => setVersion((v) => v + 1)}
        />
      ) : (
        <p className="text-sm text-muted">Loading…</p>
      )}
    </section>
  );
}

function unitOf(draft: ReminderDraft) {
  return REPEAT_UNITS.find((u) => u === draft.repeatUnit) ?? "week";
}

function Quick({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`rounded-full px-3 py-1 text-sm font-semibold transition-colors ${
        active ? "bg-sage-deep text-ink" : "bg-sage/60 text-muted hover:bg-sage hover:text-ink"
      }`}
    >
      {children}
    </button>
  );
}

/**
 * A Reminder's Alerts and what happens when it isn't done: its Category's, unless changed for
 * just this Reminder (D-028, issue #26). Medicines keep their own rules and don't show this.
 */
function RulesFields({
  draft,
  customCategory,
  update,
}: {
  draft: ReminderDraft;
  customCategory: CustomCategory | undefined;
  update: (patch: Partial<ReminderDraft>) => void;
}) {
  const ids = useId();
  const builtIn: CategoryId = isCategory(draft.category) ? draft.category : "todo";
  const categoryName = customCategory?.name ?? category(builtIn).label;
  const categoryAlerts: AlertOffset[] = customCategory?.alerts ?? CATEGORY_ALERTS[builtIn];
  const categoryRule = (customCategory?.whenNotDone ?? category(builtIn).whenNotDone) as ChosenWhenNotDone;
  const alerts = draft.alertsOverride ?? categoryAlerts;
  const rule = (draft.whenNotDoneOverride as ChosenWhenNotDone | null | undefined) ?? categoryRule;
  const ruleLabel = WHEN_NOT_DONE_CHOICES.find((c) => c.id === rule)?.label ?? "";
  const changed = draft.alertsOverride != null || draft.whenNotDoneOverride != null;
  const keys = new Set(alerts.map(offsetKey));

  return (
    <details className="group rounded-xl border border-line px-4 py-3" open={changed || undefined}>
      <summary className="cursor-pointer list-none text-[15px]">
        <span className="flex items-center justify-between gap-3">
          <span className="font-semibold">Alerts and if it isn’t done</span>
          <span className="text-sm font-semibold text-accent group-open:hidden">Change</span>
        </span>
        <span className="mt-0.5 block text-sm text-muted">
          {describeAlerts(alerts)} · {ruleLabel}
          {changed ? " · changed for this Reminder" : ` · as for ${categoryName}`}
        </span>
      </summary>
      <div className="mt-4 flex flex-col gap-4">
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 text-sm font-semibold">Alerts</legend>
          <div className="flex flex-wrap gap-2">
            {ALERT_CHOICES.map((c) => (
              <label key={c.key} className="cursor-pointer">
                <input
                  type="checkbox"
                  checked={keys.has(c.key)}
                  onChange={(e) => {
                    const next = e.target.checked ? [...alerts, c.offset] : alerts.filter((o) => offsetKey(o) !== c.key);
                    update({ alertsOverride: ALERT_CHOICES.filter((x) => next.some((o) => offsetKey(o) === x.key)).map((x) => x.offset) });
                  }}
                  className="peer sr-only"
                />
                <span className="inline-block rounded-full border border-line-strong px-3 py-1 text-sm font-semibold transition-colors peer-checked:border-accent peer-checked:bg-sage peer-checked:text-accent peer-focus-visible:outline-3 peer-focus-visible:outline-accent hover:bg-sage">
                  {c.label}
                </span>
              </label>
            ))}
          </div>
        </fieldset>
        <fieldset className="flex flex-col gap-1.5">
          <legend className="mb-1 text-sm font-semibold">If it isn’t done</legend>
          {WHEN_NOT_DONE_CHOICES.map((c) => (
            <label key={c.id} htmlFor={`${ids}-${c.id}`} className="flex items-start gap-2.5 text-[15px]">
              <input
                id={`${ids}-${c.id}`}
                type="radio"
                name={`${ids}-rule`}
                checked={rule === c.id}
                onChange={() => update({ whenNotDoneOverride: c.id })}
                className="mt-1 size-4 accent-(--accent)"
              />
              <span>
                <span className="font-semibold">{c.label}</span>
                <span className="block text-sm text-muted">{c.hint}</span>
              </span>
            </label>
          ))}
        </fieldset>
        {changed ? (
          <button
            type="button"
            onClick={() => update({ alertsOverride: null, whenNotDoneOverride: null })}
            className="self-start text-sm font-semibold text-accent underline-offset-4 hover:underline"
          >
            Use {categoryName}’s Alerts and rule again
          </button>
        ) : null}
      </div>
    </details>
  );
}

function Switch({
  id,
  label,
  hint,
  checked,
  onChange,
}: {
  id: string;
  label: string;
  hint: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-4">
      <div className="leading-snug">
        <label htmlFor={id} className="text-sm font-semibold">
          {label}
        </label>
        <p id={`${id}-hint`} className="text-sm text-muted">
          {hint}
        </p>
      </div>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        aria-describedby={`${id}-hint`}
        onClick={() => onChange(!checked)}
        className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${checked ? "bg-accent" : "bg-line-strong"}`}
      >
        <span
          aria-hidden="true"
          className={`absolute top-1 left-1 size-5 rounded-full bg-surface shadow transition-transform duration-300 ease-out-soft ${
            checked ? "translate-x-5" : ""
          }`}
        />
      </button>
    </div>
  );
}

function Select({
  id,
  label,
  value,
  onChange,
  children,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-semibold">
        {label}
      </label>
      <select id={id} className={`${fieldClass} appearance-auto`} value={value} onChange={(e) => onChange(e.target.value)}>
        {children}
      </select>
    </div>
  );
}
