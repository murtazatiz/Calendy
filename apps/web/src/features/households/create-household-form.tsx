"use client";

import { DEFAULT_HOUSEHOLD_NAME, HOUSEHOLD_NAME_MAX } from "@calendy/core";
import { useRouter } from "next/navigation";
import { type FormEvent, useId, useState, useTransition } from "react";
import { fieldClass } from "@/components/auth-shell";
import { Button } from "@/components/button";
import { createHousehold } from "./actions";

/** Name and create the person's one Household (D-062). */
export function CreateHouseholdForm({ goTo, label = "Create Household" }: { goTo?: string; label?: string }) {
  const router = useRouter();
  const id = useId();
  const [name, setName] = useState(DEFAULT_HOUSEHOLD_NAME);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function submit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    startTransition(async () => {
      const outcome = await createHousehold(name);
      if (!outcome.ok) setError(outcome.message);
      else if (goTo) router.push(goTo);
    });
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-3" noValidate>
      <div className="flex flex-col gap-1.5">
        <label htmlFor={id} className="text-sm font-semibold">
          Name your Household
        </label>
        <input
          id={id}
          className={fieldClass}
          value={name}
          maxLength={HOUSEHOLD_NAME_MAX}
          onChange={(e) => setName(e.target.value)}
          aria-describedby={`${id}-hint`}
        />
        <p id={`${id}-hint`} className="text-sm text-muted">
          For example Home, Our flat or Parents. You can add people next.
        </p>
      </div>
      <Button type="submit" label={label} busy={pending} busyLabel="Creating…" arrow className="self-start" />
      {error ? (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      ) : null}
    </form>
  );
}
