"use client";

import { askResultText } from "@calendy/core";
import { type FormEvent, useId, useState, useTransition } from "react";
import { fieldClass } from "@/components/auth-shell";
import { Button } from "@/components/button";
import { askToJoin } from "./actions";

/** Ask someone already on Calendy to join, by Username or email (D-045). No email is sent. */
export function AskToJoinForm({ householdId, householdName }: { householdId: string; householdName: string }) {
  const id = useId();
  const [who, setWho] = useState("");
  const [message, setMessage] = useState<{ text: string; ok: boolean } | null>(null);
  const [pending, startTransition] = useTransition();

  function submit(event: FormEvent) {
    event.preventDefault();
    const asked = who;
    setMessage(null);
    startTransition(async () => {
      const outcome = await askToJoin(householdId, asked);
      if (!outcome.ok) {
        setMessage({ text: outcome.message, ok: false });
        return;
      }
      const words = askResultText(outcome.result, asked, householdName);
      setMessage(words);
      if (words.ok) setWho("");
    });
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-2" noValidate>
      <label htmlFor={id} className="text-sm font-semibold">
        Add someone already on Calendy
      </label>
      <div className="flex flex-col gap-2 sm:flex-row">
        <input
          id={id}
          className={`${fieldClass} sm:flex-1`}
          value={who}
          onChange={(e) => setWho(e.target.value)}
          placeholder="Username or email"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          aria-describedby={`${id}-hint`}
        />
        <Button type="submit" label="Ask to join" busy={pending} busyLabel="Asking…" className="sm:h-12" />
      </div>
      <p id={`${id}-hint`} className="text-sm text-muted">
        They’ll see your request in Calendy and choose whether to join.
      </p>
      {message ? (
        <p role={message.ok ? "status" : "alert"} className={`text-sm font-medium ${message.ok ? "text-ink" : "text-danger"}`}>
          {message.text}
        </p>
      ) : null}
    </form>
  );
}
