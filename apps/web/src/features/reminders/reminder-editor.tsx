"use client";

import {
  CATEGORIES,
  category,
  type CategoryId,
  checkDraft,
  deviceTimeZone,
  formatDayHeading,
  formatTime,
  isoDate,
  localDateIn,
  newDraft,
  type ReminderDraft,
  reminderStatus,
  shownName,
  TITLE_MAX,
  TODAY_GROUP_LABELS,
} from "@calendy/core";
import { type FormEvent, type ReactNode, useEffect, useId, useRef, useState, useTransition } from "react";
import { fieldClass } from "@/components/auth-shell";
import { Button } from "@/components/button";
import type { Household } from "@/features/households/queries";
import { deleteReminder, saveReminder } from "./actions";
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

function draftFrom(reminder: Reminder): ReminderDraft {
  return {
    title: reminder.title,
    category: reminder.category,
    important: reminder.important,
    dueDate: reminder.dueDate ?? "",
    dueTime: reminder.dueTime?.slice(0, 5) ?? "",
    notes: reminder.notes ?? "",
    householdId: reminder.householdId,
    assigneeId: reminder.assigneeId ?? reminder.createdBy ?? "",
    isPrivate: reminder.isPrivate,
  };
}

/** Add or change a Reminder, in a sheet over Today. */
export function ReminderEditor({
  reminder,
  households,
  personId,
  defaultHouseholdId,
  onClose,
  onSaved,
  onDeleted,
}: {
  reminder: Reminder | null;
  households: Household[];
  personId: string;
  defaultHouseholdId: string;
  onClose: () => void;
  onSaved: (householdId: string, message: string) => void;
  onDeleted: (reminder: Reminder) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const ids = useId();
  const [draft, setDraft] = useState<ReminderDraft>(() =>
    reminder ? draftFrom(reminder) : newDraft(defaultHouseholdId, personId),
  );
  // Important follows the Category's default until the person sets it themselves (D-047).
  const [importantSet, setImportantSet] = useState(
    () => reminder !== null && reminder.important !== category(reminder.category).important,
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
    update(importantSet ? { category: id } : { category: id, important: category(id).important });
  }

  function pickHousehold(id: string) {
    const next = households.find((h) => h.id === id);
    const stillThere = next?.members.some((m) => m.id === draft.assigneeId);
    update({ householdId: id, assigneeId: stillThere ? draft.assigneeId : personId });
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
    startTransition(async () => {
      const outcome = await saveReminder(reminder?.id ?? null, draft);
      if (!outcome.ok) {
        setProblem(outcome);
        return;
      }
      const v = checked.value;
      const status = reminderStatus(
        { category: v.category, important: v.important, dueDate: v.due_date, dueTime: v.due_time, doneAt: reminder?.doneAt ?? null },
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
                  checked={draft.category === c.id}
                  onChange={() => pickCategory(c.id)}
                  className="peer sr-only"
                />
                <span className="inline-block rounded-full border border-line-strong px-3.5 py-1.5 text-sm font-semibold transition-colors peer-checked:border-accent peer-checked:bg-accent peer-checked:text-on-accent peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent hover:bg-sage peer-checked:hover:bg-accent">
                  {c.label}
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
            <div className="flex flex-col gap-1.5">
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

        {problem && !["title", "dueDate", "dueTime", "notes"].includes(problem.field ?? "") ? (
          <p role="alert" className="text-sm text-danger">
            {problem.message}
          </p>
        ) : null}

        <div className="sticky bottom-0 -mx-5 flex flex-wrap items-center gap-2 border-t border-line bg-surface px-5 pt-3 pb-[max(16px,env(safe-area-inset-bottom))] sm:-mx-7 sm:px-7">
          {reminder ? (
            <button
              type="button"
              onClick={remove}
              disabled={pending}
              className={`rounded-full px-4 py-2.5 text-sm font-semibold transition-colors ${
                confirmDelete ? "bg-danger text-white" : "text-danger hover:bg-(--pill-red-bg)"
              }`}
            >
              {confirmDelete ? "Delete for everyone?" : "Delete"}
            </button>
          ) : null}
          <div className="ml-auto flex gap-2">
            <Button type="button" variant="quiet" label="Cancel" onClick={() => dialog.current?.close()} />
            <Button type="submit" label={reminder ? "Save" : "Add"} busy={pending} busyLabel="Saving…" />
          </div>
        </div>
      </form>
    </dialog>
  );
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
