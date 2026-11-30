"use client";

import { checkItem, ITEM_KINDS, type ItemDraft, newItemDraft } from "@calendy/core";
import { useRouter } from "next/navigation";
import { type FormEvent, type ReactNode, useEffect, useId, useRef, useState, useTransition } from "react";
import { fieldClass } from "@/components/auth-shell";
import { Button } from "@/components/button";
import type { Household } from "@/features/households/queries";
import { deleteItem, saveItem } from "./actions";
import type { Item } from "./queries";

function draftFrom(item: Item): ItemDraft {
  return {
    name: item.name,
    kind: item.kind,
    brand: item.brand ?? "",
    model: item.model ?? "",
    purchaseDate: item.purchaseDate ?? "",
    warrantyUntil: item.warrantyUntil ?? "",
    policyNumber: item.policyNumber ?? "",
    notes: item.notes ?? "",
    householdId: item.householdId,
    isPrivate: item.isPrivate,
  };
}

const NEEDS_NUMBER = new Set(["vehicle", "id_document", "insurance", "subscription"]);

/** Add or change an Item (issue #18), in a sheet. */
export function ItemEditor({
  item,
  households,
  personId,
  defaultHouseholdId,
  initial,
  onClose,
  onSaved,
}: {
  item: Item | null;
  households: Household[];
  personId: string;
  defaultHouseholdId: string;
  /** Starting values for a new Item, e.g. a name from a file's name. */
  initial?: Partial<ItemDraft>;
  onClose: () => void;
  onSaved: (message: string, id?: string) => void;
}) {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const ids = useId();
  const [draft, setDraft] = useState<ItemDraft>(() => (item ? draftFrom(item) : { ...newItemDraft(defaultHouseholdId), ...initial }));
  const [remindWarranty, setRemindWarranty] = useState(true);
  const [problem, setProblem] = useState<{ message: string; field?: keyof ItemDraft } | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [pending, startTransition] = useTransition();
  const update = (patch: Partial<ItemDraft>) => setDraft((d) => ({ ...d, ...patch }));

  useEffect(() => {
    const el = dialog.current;
    if (el && !el.open) el.showModal();
  }, []);

  function submit(e: FormEvent) {
    e.preventDefault();
    const checked = checkItem(draft);
    if (!checked.ok) {
      setProblem(checked);
      return;
    }
    setProblem(null);
    startTransition(async () => {
      const result = await saveItem(item?.id ?? null, draft, remindWarranty);
      if (!result.ok) setProblem(result);
      else onSaved(item ? `Saved: ${checked.value.name}` : `Added to My Stuff: ${checked.value.name}`, result.id);
    });
  }

  function remove() {
    if (!item) return;
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    startTransition(async () => {
      const result = await deleteItem(item.id);
      if (!result.ok) setProblem(result);
      else {
        onClose();
        router.push("/stuff");
      }
    });
  }

  const error = (field: keyof ItemDraft) =>
    problem?.field === field ? (
      <p role="alert" className="text-sm text-danger">
        {problem.message}
      </p>
    ) : null;
  const canSetPrivacy = !item || item.createdBy === personId;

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
            {item ? "Edit Item" : "New Item"}
          </h2>
          <button type="button" onClick={() => dialog.current?.close()} aria-label="Close" className="grid size-10 place-items-center rounded-full text-muted hover:bg-sage hover:text-ink">
            <svg viewBox="0 0 16 16" aria-hidden="true" className="size-4" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round">
              <path d="M4 4l8 8M12 4l-8 8" />
            </svg>
          </button>
        </div>

        <Field id={`${ids}-name`} label="What is it?">
          <input id={`${ids}-name`} className={fieldClass} value={draft.name} maxLength={100} placeholder="e.g. Bedroom AC" autoFocus={!item} onChange={(e) => update({ name: e.target.value })} />
          {error("name")}
        </Field>

        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 text-sm font-semibold">Kind</legend>
          <div className="flex flex-wrap gap-2">
            {ITEM_KINDS.map((k) => (
              <label key={k.id} className="cursor-pointer" title={k.example}>
                <input type="radio" name="kind" value={k.id} checked={draft.kind === k.id} onChange={() => update({ kind: k.id })} className="peer sr-only" />
                <span className="inline-block rounded-full border border-line-strong px-3.5 py-1.5 text-sm font-semibold transition-colors peer-checked:border-accent peer-checked:bg-accent peer-checked:text-on-accent peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent hover:bg-sage peer-checked:hover:bg-accent">
                  {k.label}
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        <div className="grid grid-cols-2 gap-3">
          <Field id={`${ids}-brand`} label="Brand" optional>
            <input id={`${ids}-brand`} className={fieldClass} value={draft.brand} maxLength={80} onChange={(e) => update({ brand: e.target.value })} />
          </Field>
          <Field id={`${ids}-model`} label="Model" optional>
            <input id={`${ids}-model`} className={fieldClass} value={draft.model} maxLength={80} onChange={(e) => update({ model: e.target.value })} />
          </Field>
          <Field id={`${ids}-purchaseDate`} label="Bought on" optional>
            <input id={`${ids}-purchaseDate`} type="date" className={fieldClass} value={draft.purchaseDate} onChange={(e) => update({ purchaseDate: e.target.value })} />
            {error("purchaseDate")}
          </Field>
          <Field id={`${ids}-warrantyUntil`} label={draft.kind === "insurance" || draft.kind === "subscription" ? "Renews or ends on" : "Warranty until"} optional>
            <input id={`${ids}-warrantyUntil`} type="date" className={fieldClass} value={draft.warrantyUntil} onChange={(e) => update({ warrantyUntil: e.target.value })} />
            {error("warrantyUntil")}
          </Field>
        </div>
        {!item && draft.warrantyUntil ? (
          <label className="-mt-2 flex items-center gap-2 text-sm">
            <input type="checkbox" checked={remindWarranty} onChange={(e) => setRemindWarranty(e.target.checked)} className="size-4 accent-(--accent)" />
            Remind me before it ends (30 and 7 days before)
          </label>
        ) : null}

        {NEEDS_NUMBER.has(draft.kind) ? (
          <Field id={`${ids}-policyNumber`} label={draft.kind === "vehicle" ? "Registration number" : draft.kind === "id_document" ? "Document number" : "Policy or account number"} optional>
            <input id={`${ids}-policyNumber`} className={fieldClass} value={draft.policyNumber} maxLength={80} onChange={(e) => update({ policyNumber: e.target.value })} />
          </Field>
        ) : null}

        {households.length > 1 ? (
          <Field id={`${ids}-household`} label="Household">
            <select id={`${ids}-household`} className={`${fieldClass} appearance-auto`} value={draft.householdId} onChange={(e) => update({ householdId: e.target.value })}>
              {households.map((h) => (
                <option key={h.id} value={h.id}>
                  {h.name}
                </option>
              ))}
            </select>
          </Field>
        ) : null}

        {canSetPrivacy ? (
          <label className="flex items-start gap-2.5 text-[15px]">
            <input type="checkbox" checked={draft.isPrivate} onChange={(e) => update({ isPrivate: e.target.checked })} className="mt-1 size-4 accent-(--accent)" />
            <span>
              <span className="font-semibold">Private</span>
              <span className="block text-sm text-muted">Only you can see it and its files.</span>
            </span>
          </label>
        ) : null}

        <Field id={`${ids}-notes`} label="Notes" optional>
          <textarea id={`${ids}-notes`} rows={2} className={`${fieldClass} h-auto min-h-20 py-3`} value={draft.notes} onChange={(e) => update({ notes: e.target.value })} />
        </Field>

        {problem && !problem.field ? (
          <p role="alert" className="text-sm text-danger">
            {problem.message}
          </p>
        ) : null}

        <div className="sticky bottom-0 -mx-5 flex flex-wrap items-center gap-2 border-t border-line bg-surface px-5 pt-3 pb-[max(16px,env(safe-area-inset-bottom))] sm:-mx-7 sm:px-7">
          {item ? (
            <button
              type="button"
              onClick={remove}
              disabled={pending}
              className={`rounded-full px-4 py-2.5 text-sm font-semibold ${confirmDelete ? "bg-danger text-white" : "text-danger hover:bg-(--pill-red-bg)"}`}
            >
              {confirmDelete ? "Delete it and its files?" : "Delete"}
            </button>
          ) : null}
          <div className="ml-auto flex gap-2">
            <Button type="button" variant="quiet" label="Cancel" onClick={() => dialog.current?.close()} />
            <Button type="submit" label={item ? "Save" : "Add"} busy={pending} busyLabel="Saving…" />
          </div>
        </div>
      </form>
    </dialog>
  );
}

function Field({ id, label, optional = false, children }: { id: string; label: string; optional?: boolean; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-semibold">
        {label} {optional ? <span className="font-normal text-muted">(optional)</span> : null}
      </label>
      {children}
    </div>
  );
}
