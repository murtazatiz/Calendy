"use client";

import { AI_PROVIDERS, type AiProvider, providerLabel } from "@calendy/core";
import { type FormEvent, useState, useTransition } from "react";
import { fieldClass } from "@/components/auth-shell";
import { Button } from "@/components/button";
import { removeAiKey, saveAiKey, shareAiKey } from "./actions";
import type { AiKeyStatus } from "./queries";

const dateFormat = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric" });

/** Settings for the person's own AI key (issue #20, D-007, D-015, D-038). */
export function AiKeySetting({
  status,
  households,
  personId,
}: {
  status: AiKeyStatus;
  households: { id: string; name: string }[];
  personId: string;
}) {
  const [provider, setProvider] = useState<AiProvider>(status.own?.provider ?? "anthropic");
  const [key, setKey] = useState("");
  const [replacing, setReplacing] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, startTransition] = useTransition();
  const run = (work: () => Promise<{ ok: boolean; message: string }>, after?: () => void) =>
    startTransition(async () => {
      const result = await work();
      setMessage({ ok: result.ok, text: result.message });
      if (result.ok) after?.();
    });

  function save(e: FormEvent) {
    e.preventDefault();
    setMessage(null);
    run(
      () => saveAiKey(provider, key),
      () => {
        setKey("");
        setReplacing(false);
      },
    );
  }

  const sharedWithMe = status.shared.filter((s) => s.ownerId !== personId);
  const form = (
    <form onSubmit={save} className="flex flex-col gap-4" autoComplete="off">
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-sm font-semibold">Which AI</legend>
        <div className="flex flex-wrap gap-2">
          {AI_PROVIDERS.map((p) => (
            <label key={p.id} className="cursor-pointer">
              <input type="radio" name="provider" value={p.id} checked={provider === p.id} onChange={() => setProvider(p.id)} className="peer sr-only" />
              <span className="inline-block rounded-full border border-line-strong px-4 py-1.5 text-sm font-semibold peer-checked:border-accent peer-checked:bg-accent peer-checked:text-on-accent peer-focus-visible:outline-3 peer-focus-visible:outline-accent hover:bg-sage peer-checked:hover:bg-accent">
                {p.label}
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <div className="flex flex-col gap-1.5">
        <label htmlFor="ai-key" className="text-sm font-semibold">
          Your {providerLabel(provider)} key
        </label>
        <input
          id="ai-key"
          type="password"
          className={fieldClass}
          value={key}
          onChange={(e) => setKey(e.target.value)}
          autoComplete="off"
          spellCheck={false}
          placeholder="Paste it here"
        />
        <p className="text-sm text-muted">
          Get one at {AI_PROVIDERS.find((p) => p.id === provider)?.where}. Using it costs a little on your own{" "}
          {AI_PROVIDERS.find((p) => p.id === provider)?.company} account. Calendy checks it, keeps it encrypted, and never
          shows it again.
        </p>
      </div>
      <div className="flex gap-2">
        <Button type="submit" label="Save key" busy={pending} busyLabel="Checking…" />
        {replacing ? <Button type="button" variant="quiet" label="Cancel" onClick={() => setReplacing(false)} /> : null}
      </div>
    </form>
  );

  return (
    <div className="flex flex-col gap-4">
      {status.own && !replacing ? (
        <div className="flex flex-col gap-3">
          <p className="text-[15px]">
            <strong className="font-semibold">Your {providerLabel(status.own.provider)} key</strong> is saved (since{" "}
            {dateFormat.format(new Date(status.own.savedAt))}). It can’t be shown again.
          </p>
          {households.length ? (
            <label className="flex flex-wrap items-center gap-2 text-sm">
              <span className="font-semibold">Share it with</span>
              <select
                aria-label="Share your key with"
                className={`${fieldClass.replace("w-full", "")} h-10 appearance-auto px-3 text-sm`}
                value={status.own.sharedHouseholdId ?? ""}
                disabled={pending}
                onChange={(e) => run(() => shareAiKey(e.target.value || null))}
              >
                <option value="">Nobody</option>
                {households.map((h) => (
                  <option key={h.id} value={h.id}>
                    {h.name}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
          <p className="text-sm text-muted">
            Sharing lets Members without a key use AI, charged to your key. It never shows you anyone’s Private things.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="quiet" label="Replace key" onClick={() => setReplacing(true)} />
            <button
              type="button"
              disabled={pending}
              onClick={() => run(() => removeAiKey())}
              className="rounded-full px-4 py-2.5 text-sm font-semibold text-danger hover:bg-(--pill-red-bg)"
            >
              Remove key
            </button>
          </div>
        </div>
      ) : (
        form
      )}
      {sharedWithMe.length ? (
        <ul className="flex flex-col gap-1 text-[15px]">
          {sharedWithMe.map((s) => (
            <li key={`${s.householdId}${s.ownerId}`}>
              {s.ownerName} shares a {providerLabel(s.provider)} key with {households.find((h) => h.id === s.householdId)?.name ?? "a Household"}
              : AI works for you there.
            </li>
          ))}
        </ul>
      ) : null}
      {message ? (
        <p role={message.ok ? "status" : "alert"} className={`text-sm ${message.ok ? "text-ink" : "text-danger"}`}>
          {message.text}
        </p>
      ) : null}
    </div>
  );
}
