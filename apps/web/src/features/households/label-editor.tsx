"use client";

import { LABEL_MAX } from "@calendy/core";
import { type FormEvent, useId, useState, useTransition } from "react";
import { setLabel } from "./actions";

/** Set your own Label for a fellow Member, e.g. "Dad" (D-058). Only you see it. */
export function LabelEditor({ personId, name, label }: { personId: string; name: string; label: string | null }) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState(label ?? "");
  const [problem, setProblem] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function save(next: string) {
    setProblem(null);
    startTransition(async () => {
      const outcome = await setLabel(personId, next);
      if (!outcome.ok) setProblem(outcome.message);
      else setOpen(false);
    });
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => {
          setValue(label ?? "");
          setOpen(true);
        }}
        aria-label={label ? `Change your Label for ${name}` : `Set your Label for ${name}`}
        className="rounded-full px-3 py-1.5 text-sm font-semibold text-accent hover:bg-sage"
      >
        {label ? "Change Label" : "Set Label"}
      </button>
    );
  }

  return (
    <form
      onSubmit={(e: FormEvent) => {
        e.preventDefault();
        save(value);
      }}
      className="flex w-full flex-col gap-2 rounded-xl bg-sage p-3"
    >
      <label htmlFor={id} className="text-sm font-semibold">
        What do you call {name}?
      </label>
      <div className="flex flex-wrap gap-2">
        <input
          id={id}
          value={value}
          maxLength={LABEL_MAX}
          autoFocus
          placeholder="e.g. Dad, Didi, Nani"
          onChange={(e) => setValue(e.target.value)}
          className="h-10 min-w-0 flex-1 rounded-lg border border-line-strong bg-surface px-3 text-base text-ink focus:border-accent focus:outline-none"
        />
        <button type="submit" disabled={pending} className="rounded-full bg-accent px-4 text-sm font-semibold text-on-accent disabled:opacity-60">
          {pending ? "Saving…" : "Save"}
        </button>
        {label ? (
          <button type="button" disabled={pending} onClick={() => save("")} className="rounded-full px-3 text-sm font-semibold text-danger">
            Remove
          </button>
        ) : null}
        <button type="button" onClick={() => setOpen(false)} className="rounded-full px-3 text-sm font-semibold text-muted">
          Cancel
        </button>
      </div>
      <p className="text-sm text-muted">Only you see this. Everyone else still sees “{name}”.</p>
      {problem ? (
        <p role="alert" className="text-sm text-danger">
          {problem}
        </p>
      ) : null}
    </form>
  );
}
