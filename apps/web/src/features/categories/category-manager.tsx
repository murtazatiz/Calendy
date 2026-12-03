"use client";

import {
  ALERT_CHOICES,
  CATEGORIES,
  type CategoryDraft,
  type CustomCategory,
  describeAlerts,
  newCategoryDraft,
  offsetKey,
  WHEN_NOT_DONE_CHOICES,
} from "@calendy/core";
import { type ReactNode, useEffect, useId, useRef, useState, useTransition } from "react";
import { fieldClass } from "@/components/auth-shell";
import { Button } from "@/components/button";
import { categoryUses, removeCategory, saveCategory } from "./actions";

// A Household's own Categories (issue #26, D-040), on the Household page: every Member sees them,
// and any Member can add, change or remove one.

export function CategoryManager({ householdId, householdName, categories }: { householdId: string; householdName: string; categories: CustomCategory[] }) {
  const [editing, setEditing] = useState<CustomCategory | "new" | null>(null);
  const [removing, setRemoving] = useState<CustomCategory | null>(null);
  const [status, setStatus] = useState<string | null>(null);

  return (
    <section aria-label={`Categories in ${householdName}`} className="mt-6">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-bold text-muted">Your own Categories</h3>
        <button type="button" onClick={() => setEditing("new")} className="rounded-full px-3 py-1.5 text-sm font-semibold text-accent hover:bg-sage">
          Add a Category
        </button>
      </div>
      {categories.length === 0 ? (
        <p className="text-sm text-muted">
          Besides Bills, Chores and the rest, add Categories of your own, like “School” or “Car”, each with its own Alerts. Everyone in {householdName} can use them.
        </p>
      ) : (
        <ul className="flex flex-col divide-y divide-line rounded-xl border border-line bg-tile">
          {categories.map((c) => (
            <li key={c.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3">
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{c.name}</p>
                <p className="text-sm text-muted">
                  {[describeAlerts(c.alerts), WHEN_NOT_DONE_CHOICES.find((w) => w.id === c.whenNotDone)?.label, c.important ? "Important" : null].filter(Boolean).join(" · ")}
                </p>
              </div>
              <button type="button" onClick={() => setEditing(c)} aria-label={`Edit ${c.name}`} className="rounded-full px-3 py-1.5 text-sm font-semibold text-accent hover:bg-sage">
                Edit
              </button>
              <button
                type="button"
                onClick={() => setRemoving(c)}
                aria-label={`Remove ${c.name}`}
                className="rounded-full px-3 py-1.5 text-sm font-semibold text-danger hover:bg-(--pill-red-bg)"
              >
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}
      {status ? (
        <p role="status" className="mt-2 text-sm text-accent">
          {status}
        </p>
      ) : null}

      {editing ? (
        <CategoryEditor
          householdId={householdId}
          category={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={(message) => {
            setEditing(null);
            setStatus(message);
          }}
        />
      ) : null}
      {removing ? (
        <RemoveCategory
          category={removing}
          others={categories.filter((c) => c.id !== removing.id)}
          onClose={() => setRemoving(null)}
          onRemoved={(message) => {
            setRemoving(null);
            setStatus(message);
          }}
        />
      ) : null}
    </section>
  );
}

/** Closes the sheet a button is in (its dialog then reports back through onClose). */
const closeSheet = (e: { currentTarget: Element }) => e.currentTarget.closest("dialog")?.close();

function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const ids = useId();
  useEffect(() => {
    const el = dialog.current;
    if (el && !el.open) el.showModal();
  }, []);
  return (
    <dialog
      ref={dialog}
      aria-labelledby={`${ids}-title`}
      onClose={onClose}
      onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}
      className="sheet mx-0 mt-auto mb-0 max-h-[92dvh] w-full max-w-none overflow-y-auto rounded-t-[28px] bg-surface p-0 text-ink sm:m-auto sm:max-w-lg sm:rounded-[28px]"
    >
      <div className="flex flex-col gap-5 p-5 sm:p-7">
        <h2 id={`${ids}-title`} className="font-display text-[1.9rem] leading-tight font-semibold">
          {title}
        </h2>
        {children}
      </div>
    </dialog>
  );
}

function CategoryEditor({
  householdId,
  category,
  onClose,
  onSaved,
}: {
  householdId: string;
  category: CustomCategory | null;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const ids = useId();
  const [draft, setDraft] = useState<CategoryDraft>(() =>
    category ? { name: category.name, important: category.important, whenNotDone: category.whenNotDone, alerts: category.alerts } : newCategoryDraft(),
  );
  const [problem, setProblem] = useState<{ message: string; field?: keyof CategoryDraft } | null>(null);
  const [pending, startTransition] = useTransition();
  const keys = new Set(draft.alerts.map(offsetKey));
  const update = (patch: Partial<CategoryDraft>) => setDraft((d) => ({ ...d, ...patch }));

  return (
    <Sheet title={category ? `Edit ${category.name}` : "New Category"} onClose={onClose}>
      {(
        <form
          noValidate
          className="flex flex-col gap-5"
          onSubmit={(e) => {
            e.preventDefault();
            setProblem(null);
            startTransition(async () => {
              const result = await saveCategory(householdId, category?.id ?? null, draft);
              if (!result.ok) setProblem(result);
              else onSaved(category ? `Saved: ${draft.name.trim()}` : `Added the ${draft.name.trim()} Category`);
            });
          }}
        >
          <div className="flex flex-col gap-1.5">
            <label htmlFor={`${ids}-name`} className="text-sm font-semibold">
              Name
            </label>
            <input id={`${ids}-name`} className={fieldClass} value={draft.name} maxLength={40} autoFocus placeholder="e.g. School" onChange={(e) => update({ name: e.target.value })} />
            {problem?.field === "name" ? (
              <p role="alert" className="text-sm text-danger">
                {problem.message}
              </p>
            ) : null}
          </div>

          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 text-sm font-semibold">Alerts</legend>
            <div className="flex flex-wrap gap-2">
              {ALERT_CHOICES.map((c) => (
                <label key={c.key} className="cursor-pointer">
                  <input
                    type="checkbox"
                    checked={keys.has(c.key)}
                    onChange={(e) =>
                      update({ alerts: e.target.checked ? [...draft.alerts, c.offset] : draft.alerts.filter((o) => offsetKey(o) !== c.key) })
                    }
                    className="peer sr-only"
                  />
                  <span className="inline-block rounded-full border border-line-strong px-3 py-1 text-sm font-semibold transition-colors peer-checked:border-accent peer-checked:bg-sage peer-checked:text-accent peer-focus-visible:outline-3 peer-focus-visible:outline-accent hover:bg-sage">
                    {c.label}
                  </span>
                </label>
              ))}
            </div>
            {problem?.field === "alerts" ? (
              <p role="alert" className="text-sm text-danger">
                {problem.message}
              </p>
            ) : null}
          </fieldset>

          <fieldset className="flex flex-col gap-1.5">
            <legend className="mb-1 text-sm font-semibold">If it isn’t done</legend>
            {WHEN_NOT_DONE_CHOICES.map((c) => (
              <label key={c.id} className="flex items-start gap-2.5 text-[15px]">
                <input type="radio" name={`${ids}-rule`} checked={draft.whenNotDone === c.id} onChange={() => update({ whenNotDone: c.id })} className="mt-1 size-4 accent-(--accent)" />
                <span>
                  <span className="font-semibold">{c.label}</span>
                  <span className="block text-sm text-muted">{c.hint}</span>
                </span>
              </label>
            ))}
          </fieldset>

          <label className="flex items-start gap-2.5 text-[15px]">
            <input type="checkbox" checked={draft.important} onChange={(e) => update({ important: e.target.checked })} className="mt-1 size-4 accent-(--accent)" />
            <span>
              <span className="font-semibold">Important</span>
              <span className="block text-sm text-muted">Its Reminders turn red when they’re late. Each one can still change this.</span>
            </span>
          </label>

          {problem && !problem.field ? (
            <p role="alert" className="text-sm text-danger">
              {problem.message}
            </p>
          ) : null}
          <div className="flex justify-end gap-2 border-t border-line pt-4">
            <Button type="button" variant="quiet" label="Cancel" onClick={closeSheet} />
            <Button type="submit" label={category ? "Save" : "Add"} busy={pending} busyLabel="Saving…" />
          </div>
        </form>
      )}
    </Sheet>
  );
}

/** Removing a Category asks where its Reminders go, when any use it (issue #26). */
function RemoveCategory({
  category,
  others,
  onClose,
  onRemoved,
}: {
  category: CustomCategory;
  others: CustomCategory[];
  onClose: () => void;
  onRemoved: (message: string) => void;
}) {
  const ids = useId();
  const [uses, setUses] = useState<number | null>(null);
  const [moveTo, setMoveTo] = useState("todo");
  const [problem, setProblem] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    let live = true;
    categoryUses(category.id).then((n) => live && setUses(n));
    return () => {
      live = false;
    };
  }, [category.id]);

  const targetName = moveTo.startsWith("custom:") ? others.find((o) => `custom:${o.id}` === moveTo)?.name : CATEGORIES.find((c) => c.id === moveTo)?.label;

  return (
    <Sheet title={`Remove ${category.name}?`} onClose={onClose}>
      {(
        <div className="flex flex-col gap-4">
          {uses === null ? (
            <p className="text-muted">Checking which Reminders use it…</p>
          ) : uses === 0 ? (
            <p>No Reminders use it, so nothing else changes.</p>
          ) : (
            <div className="flex flex-col gap-1.5">
              <label htmlFor={`${ids}-to`} className="font-semibold">
                {uses === 1 ? "1 Reminder uses it." : `${uses} Reminders use it.`} Move {uses === 1 ? "it" : "them"} to:
              </label>
              <select id={`${ids}-to`} className={`${fieldClass} appearance-auto`} value={moveTo} onChange={(e) => setMoveTo(e.target.value)}>
                {CATEGORIES.filter((c) => c.id !== "medicine").map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
                {others.map((o) => (
                  <option key={o.id} value={`custom:${o.id}`}>
                    {o.name}
                  </option>
                ))}
              </select>
              <p className="text-sm text-muted">They keep everything else, and follow {targetName}’s Alerts from now on.</p>
            </div>
          )}
          {problem ? (
            <p role="alert" className="text-sm text-danger">
              {problem}
            </p>
          ) : null}
          <div className="flex justify-end gap-2 border-t border-line pt-4">
            <Button type="button" variant="quiet" label="Cancel" onClick={closeSheet} />
            <button
              type="button"
              disabled={uses === null || pending}
              onClick={() =>
                startTransition(async () => {
                  const result = await removeCategory(category.id, moveTo);
                  if (!result.ok) setProblem(result.message);
                  else onRemoved(uses ? `Removed ${category.name}; its Reminders are now in ${targetName}` : `Removed ${category.name}`);
                })
              }
              className="rounded-full bg-danger px-5 py-2.5 text-[15px] font-semibold text-white disabled:opacity-60"
            >
              {uses ? "Move and remove" : "Remove"}
            </button>
          </div>
        </div>
      )}
    </Sheet>
  );
}
