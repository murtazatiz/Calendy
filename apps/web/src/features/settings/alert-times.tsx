"use client";

import { type FormEvent, useState, useTransition } from "react";
import { Button } from "@/components/button";
import { setAlertSettings } from "./actions";

export interface AlertTimes {
  summaryOn: boolean;
  summaryTime: string;
  quietOn: boolean;
  quietStart: string;
  quietEnd: string;
}

const field =
  "h-11 rounded-xl border border-line-strong bg-surface px-3 text-base text-ink focus:border-accent focus:outline-none disabled:opacity-50";

/** Morning summary and quiet hours (issue #15, D-041). */
export function AlertTimesSetting({ initial }: { initial: AlertTimes }) {
  const [value, setValue] = useState(initial);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, startTransition] = useTransition();
  const update = (patch: Partial<AlertTimes>) => setValue((v) => ({ ...v, ...patch }));

  function save(e: FormEvent) {
    e.preventDefault();
    setMessage(null);
    startTransition(async () => {
      const result = await setAlertSettings(value);
      setMessage(result.ok ? { ok: true, text: "Saved." } : { ok: false, text: result.message ?? "Couldn’t save that." });
    });
  }

  return (
    <form onSubmit={save} className="flex flex-col gap-5">
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 font-semibold">Morning summary</legend>
        <label className="flex items-center gap-2 text-[15px]">
          <input type="checkbox" checked={value.summaryOn} onChange={(e) => update({ summaryOn: e.target.checked })} className="size-4 accent-(--accent)" />
          Send me a summary of my day
        </label>
        <label className="flex items-center gap-3 text-sm text-muted">
          At
          <input type="time" aria-label="Summary time" value={value.summaryTime} disabled={!value.summaryOn} onChange={(e) => update({ summaryTime: e.target.value })} className={field} />
        </label>
        <p className="text-sm text-muted">What you added or were given that’s due today or late. Nothing on empty days.</p>
      </fieldset>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 font-semibold">Quiet hours</legend>
        <label className="flex items-center gap-2 text-[15px]">
          <input type="checkbox" checked={value.quietOn} onChange={(e) => update({ quietOn: e.target.checked })} className="size-4 accent-(--accent)" />
          Hold Alerts overnight
        </label>
        <div className="flex flex-wrap items-center gap-3 text-sm text-muted">
          <label className="flex items-center gap-2">
            From
            <input type="time" aria-label="Quiet from" value={value.quietStart} disabled={!value.quietOn} onChange={(e) => update({ quietStart: e.target.value })} className={field} />
          </label>
          <label className="flex items-center gap-2">
            to
            <input type="time" aria-label="Quiet until" value={value.quietEnd} disabled={!value.quietOn} onChange={(e) => update({ quietEnd: e.target.value })} className={field} />
          </label>
        </div>
        <p className="text-sm text-muted">
          Alerts wait until quiet hours end, except medicines and anything you set for a time inside them.
        </p>
      </fieldset>

      <div className="flex items-center gap-3">
        <Button type="submit" label="Save" busy={pending} busyLabel="Saving…" />
        {message ? (
          <p role={message.ok ? "status" : "alert"} className={`text-sm ${message.ok ? "text-ink" : "text-danger"}`}>
            {message.text}
          </p>
        ) : null}
      </div>
    </form>
  );
}
