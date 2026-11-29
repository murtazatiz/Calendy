"use client";

import {
  cleanName,
  normaliseUsername,
  PERSON_COLOURS,
  type PersonColourId,
  USERNAME_MAX,
  usernameProblem,
} from "@calendy/core";
import { useRouter } from "next/navigation";
import { type FormEvent, useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

type UsernameState =
  | { kind: "empty" }
  | { kind: "problem"; message: string }
  | { kind: "checking" }
  | { kind: "free" }
  | { kind: "taken" };

const field =
  "w-full rounded-xl border border-line-strong bg-surface px-4 py-3 text-base text-ink placeholder:text-muted focus:border-accent focus:outline-none";

export function WelcomeForm({ personId }: { personId: string }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [colour, setColour] = useState<PersonColourId>("teal");
  const [lookup, setLookup] = useState<{ candidate: string; free: boolean | null } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Check the Username as the person types: its format straight away, then (after a short
  // pause) whether it's free. Only the lookup result is stored; the rest is worked out here.
  const candidate = normaliseUsername(username);
  const problem = candidate ? usernameProblem(candidate) : null;
  useEffect(() => {
    if (!candidate || problem) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      const { data, error } = await createClient().rpc("username_available", { candidate });
      if (!cancelled) setLookup({ candidate, free: error ? null : data });
    }, 350);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [candidate, problem]);

  const check: UsernameState = !candidate
    ? { kind: "empty" }
    : problem
      ? { kind: "problem", message: problem }
      : lookup?.candidate !== candidate
        ? { kind: "checking" }
        : lookup.free === null
          ? { kind: "problem", message: "Couldn’t check right now. Try again." }
          : lookup.free
            ? { kind: "free" }
            : { kind: "taken" };

  async function save(event: FormEvent) {
    event.preventDefault();
    const cleanedName = cleanName(name);
    if (!cleanedName) {
      setError("Tell us your name.");
      return;
    }
    if (check.kind !== "free") {
      setError("Choose a Username that’s free.");
      return;
    }
    setBusy(true);
    setError(null);
    const { error } = await createClient()
      .from("profiles")
      .insert({ id: personId, name: cleanedName, username: normaliseUsername(username), colour });
    if (error) {
      setBusy(false);
      if (error.code === "23505") {
        setLookup({ candidate: normaliseUsername(username), free: false });
        setError("Someone just took that Username. Try another.");
      } else {
        setError("Something went wrong saving your details. Try again.");
      }
      return;
    }
    router.replace("/today");
    router.refresh();
  }

  const usernameHint = {
    empty: { text: "Family members find you by this. Letters, numbers and _ only.", tone: "text-muted" },
    problem: { text: check.kind === "problem" ? check.message : "", tone: "text-danger" },
    checking: { text: "Checking…", tone: "text-muted" },
    free: { text: `@${normaliseUsername(username)} is free.`, tone: "text-ink" },
    taken: { text: "That Username is taken. Try another.", tone: "text-danger" },
  }[check.kind];

  return (
    <form onSubmit={save} className="flex flex-col gap-7" noValidate>
      <div className="flex flex-col gap-2">
        <h1 className="font-display text-3xl font-bold tracking-tight">Welcome to Calendy</h1>
        <p className="text-muted">Three quick things, then you’re in.</p>
      </div>

      <div className="flex flex-col gap-2">
        <label htmlFor="name" className="text-sm font-semibold">
          Your name
        </label>
        <input
          id="name"
          autoComplete="given-name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          className={field}
          placeholder="Asha"
          maxLength={60}
        />
      </div>

      <div className="flex flex-col gap-2">
        <label htmlFor="username" className="text-sm font-semibold">
          Username
        </label>
        <div className="relative">
          <span className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-muted">@</span>
          <input
            id="username"
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            className={`${field} pl-9`}
            placeholder="asha"
            maxLength={USERNAME_MAX + 1}
            aria-describedby="username-hint"
          />
        </div>
        <p id="username-hint" aria-live="polite" className={`text-sm ${usernameHint.tone}`}>
          {usernameHint.text}
        </p>
      </div>

      <fieldset className="flex flex-col gap-3">
        <legend className="mb-2 text-sm font-semibold">Your colour</legend>
        <div className="grid grid-cols-8 gap-2 sm:gap-3">
          {PERSON_COLOURS.map((option) => (
            <label key={option.id} className="cursor-pointer">
              <input
                type="radio"
                name="colour"
                value={option.id}
                checked={colour === option.id}
                onChange={() => setColour(option.id)}
                className="peer sr-only"
              />
              <span className="sr-only">{option.label}</span>
              <span
                aria-hidden="true"
                className="block aspect-square w-full max-w-11 rounded-full ring-offset-2 ring-offset-page peer-checked:ring-3 peer-checked:ring-ink peer-focus-visible:outline-3 peer-focus-visible:outline-accent"
                style={{ background: `var(--person-${option.id})` }}
              />
            </label>
          ))}
        </div>
        <p className="text-sm text-muted">Everything you add gets a stripe in this colour, so your family can tell who added what.</p>
      </fieldset>

      {error && (
        <p role="alert" className="text-sm font-semibold text-danger">
          {error}
        </p>
      )}
      <button
        type="submit"
        disabled={busy}
        className="w-full rounded-full bg-accent px-6 py-3 font-semibold text-on-accent hover:opacity-90 disabled:opacity-60"
      >
        {busy ? "Saving…" : "Continue"}
      </button>
    </form>
  );
}
