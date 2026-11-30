"use client";

import { newItemDraft } from "@calendy/core";
import { useRouter } from "next/navigation";
import { type FormEvent, useEffect, useRef, useState, useTransition } from "react";
import { fieldClass } from "@/components/auth-shell";
import { Button } from "@/components/button";
import { useToast } from "@/components/toast";
import { saveItem, uploadTargets } from "./actions";
import { uploadDocument } from "./upload";

type Targets = Awaited<ReturnType<typeof uploadTargets>>;
type Belongs = "new" | "item" | "reminder";

/** The camera-and-upload button in the top bar of every screen (D-051). */
export function UploadButton() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Add a photo or file"
        title="Add a photo or file"
        className="grid size-9 place-items-center rounded-full text-accent ring-1 ring-line hover:bg-sage"
      >
        <svg viewBox="0 0 20 20" aria-hidden="true" className="size-[18px]" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinejoin="round">
          <path d="M3 7.5A1.5 1.5 0 0 1 4.5 6h1.7l1.3-2h5l1.3 2h1.7A1.5 1.5 0 0 1 17 7.5v7A1.5 1.5 0 0 1 15.5 16h-11A1.5 1.5 0 0 1 3 14.5z" />
          <circle cx="10" cy="10.8" r="2.8" />
        </svg>
      </button>
      {open ? <UploadSheet onClose={() => setOpen(false)} /> : null}
    </>
  );
}

function UploadSheet({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const toast = useToast();
  const dialog = useRef<HTMLDialogElement>(null);
  const [targets, setTargets] = useState<Targets | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [belongs, setBelongs] = useState<Belongs>("new");
  const [name, setName] = useState("");
  const [householdId, setHouseholdId] = useState("");
  const [itemId, setItemId] = useState("");
  const [reminderId, setReminderId] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    const el = dialog.current;
    if (el && !el.open) el.showModal();
    let live = true;
    uploadTargets().then((t) => {
      if (!live) return;
      setTargets(t);
      setHouseholdId(t.households[0]?.id ?? "");
      setItemId(t.items[0]?.id ?? "");
      setReminderId(t.reminders[0]?.id ?? "");
    });
    return () => {
      live = false;
    };
  }, []);

  function pick(f: File | undefined) {
    if (!f) return;
    setFile(f);
    setProblem(null);
    if (!name) setName(f.name.replace(/\.[a-z0-9]+$/i, "").replace(/[-_]+/g, " ").slice(0, 100));
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    if (!file || !targets) return;
    setProblem(null);
    startTransition(async () => {
      if (belongs === "new") {
        const saved = await saveItem(null, { ...newItemDraft(householdId), name, kind: "other" });
        if (!saved.ok || !saved.id) return setProblem(saved.ok ? "Couldn’t add the Item." : saved.message);
        const up = await uploadDocument(file, { householdId, itemId: saved.id });
        if (!up.ok) return setProblem(up.message);
        dialog.current?.close();
        router.push(`/stuff/${saved.id}`);
      } else if (belongs === "item") {
        const item = targets.items.find((i) => i.id === itemId);
        if (!item) return setProblem("Pick an Item.");
        const up = await uploadDocument(file, { householdId: item.householdId, itemId: item.id });
        if (!up.ok) return setProblem(up.message);
        dialog.current?.close();
        router.push(`/stuff/${item.id}`);
      } else {
        const reminder = targets.reminders.find((r) => r.id === reminderId);
        if (!reminder) return setProblem("Pick a Reminder.");
        const up = await uploadDocument(file, { householdId: reminder.householdId, reminderId: reminder.id });
        if (!up.ok) return setProblem(up.message);
        dialog.current?.close();
        toast(`Added to ${reminder.title}`);
      }
    });
  }

  const label = "text-sm font-semibold";
  return (
    <dialog
      ref={dialog}
      aria-labelledby="upload-heading"
      onClose={onClose}
      onClick={(e) => e.target === e.currentTarget && dialog.current?.close()}
      className="sheet mx-0 mt-auto mb-0 max-h-[92dvh] w-full max-w-none overflow-y-auto rounded-t-[28px] bg-surface p-0 text-ink sm:m-auto sm:max-w-lg sm:rounded-[28px]"
    >
      <form onSubmit={submit} className="flex flex-col gap-5 p-5 sm:p-7">
        <h2 id="upload-heading" className="font-display text-[1.9rem] leading-tight font-semibold">
          Add a photo or file
        </h2>
        <p className="-mt-3 text-muted">A bill, a warranty card, a policy: Calendy keeps it safe with what it belongs to.</p>

        <div className="flex flex-wrap gap-2">
          <label className="cursor-pointer rounded-full bg-accent px-5 py-2.5 text-[15px] font-semibold text-on-accent hover:bg-accent-hover">
            Take a photo
            <input type="file" accept="image/*" capture="environment" className="sr-only" onChange={(e) => pick(e.target.files?.[0])} />
          </label>
          <label className="cursor-pointer rounded-full bg-sage px-5 py-2.5 text-[15px] font-semibold text-accent hover:bg-sage-deep">
            Choose a file
            <input type="file" accept="image/*,application/pdf" aria-label="Choose a file" className="sr-only" onChange={(e) => pick(e.target.files?.[0])} />
          </label>
        </div>
        {file ? <p className="text-sm">Chosen: <strong>{file.name}</strong></p> : null}

        {file && targets ? (
          <>
            <fieldset className="flex flex-col gap-2">
              <legend className={`${label} mb-1`}>It belongs to</legend>
              {(
                [
                  ["new", "Something new for My Stuff"],
                  ["item", "Something in My Stuff"],
                  ["reminder", "A Reminder"],
                ] as const
              )
                .filter(([b]) => (b === "item" ? targets.items.length : b === "reminder" ? targets.reminders.length : true))
                .map(([b, text]) => (
                  <label key={b} className="flex items-center gap-2 text-[15px]">
                    <input type="radio" name="belongs" checked={belongs === b} onChange={() => setBelongs(b)} className="size-4 accent-(--accent)" />
                    {text}
                  </label>
                ))}
            </fieldset>
            {belongs === "new" ? (
              <div className="flex flex-col gap-1.5">
                <label htmlFor="upload-name" className={label}>
                  What is it?
                </label>
                <input id="upload-name" className={fieldClass} value={name} maxLength={100} onChange={(e) => setName(e.target.value)} placeholder="e.g. Bedroom AC" />
                {targets.households.length > 1 ? (
                  <select aria-label="Household" className={`${fieldClass} appearance-auto`} value={householdId} onChange={(e) => setHouseholdId(e.target.value)}>
                    {targets.households.map((h) => (
                      <option key={h.id} value={h.id}>
                        {h.name}
                      </option>
                    ))}
                  </select>
                ) : null}
              </div>
            ) : belongs === "item" ? (
              <select aria-label="Item" className={`${fieldClass} appearance-auto`} value={itemId} onChange={(e) => setItemId(e.target.value)}>
                {targets.items.map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.name}
                  </option>
                ))}
              </select>
            ) : (
              <select aria-label="Reminder" className={`${fieldClass} appearance-auto`} value={reminderId} onChange={(e) => setReminderId(e.target.value)}>
                {targets.reminders.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.title}
                  </option>
                ))}
              </select>
            )}
          </>
        ) : null}

        {problem ? (
          <p role="alert" className="text-sm text-danger">
            {problem}
          </p>
        ) : null}

        <div className="flex justify-end gap-2 border-t border-line pt-4">
          <Button type="button" variant="quiet" label="Cancel" onClick={() => dialog.current?.close()} />
          <Button type="submit" label="Save" busy={pending} busyLabel="Uploading…" disabled={!file || !targets || (belongs === "new" && !name.trim())} />
        </div>
      </form>
    </dialog>
  );
}
