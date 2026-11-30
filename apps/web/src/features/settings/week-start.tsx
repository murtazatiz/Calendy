"use client";

import { useOptimistic, useTransition } from "react";
import { setWeekStart } from "./actions";

export function WeekStartSetting({ weekStart }: { weekStart: 0 | 1 }) {
  const [shown, setShown] = useOptimistic(weekStart);
  const [pending, startTransition] = useTransition();
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-1 font-semibold">Weeks start on</legend>
      <div className="flex gap-2">
        {(
          [
            [1, "Monday"],
            [0, "Sunday"],
          ] as const
        ).map(([value, label]) => (
          <label
            key={value}
            className={`flex cursor-pointer items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold ring-1 ${
              shown === value ? "bg-accent text-on-accent ring-accent" : "bg-surface text-ink ring-line hover:bg-sage"
            }`}
          >
            <input
              type="radio"
              name="week-start"
              value={value}
              checked={shown === value}
              disabled={pending}
              onChange={() =>
                startTransition(async () => {
                  setShown(value);
                  await setWeekStart(value);
                })
              }
              className="sr-only"
            />
            {label}
          </label>
        ))}
      </div>
      <p className="text-sm text-muted">The Calendar’s months and weeks follow this.</p>
    </fieldset>
  );
}
