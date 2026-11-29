"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { type FormEvent, useState } from "react";
import { createClient } from "@/lib/supabase/client";

type Step = { kind: "email" } | { kind: "code"; email: string };

const field =
  "w-full rounded-xl border border-line-strong bg-surface px-4 py-3 text-base text-ink placeholder:text-muted focus:border-accent focus:outline-none";
const button =
  "w-full rounded-full bg-accent px-6 py-3 font-semibold text-on-accent hover:opacity-90 disabled:opacity-60";

export function SignInForm() {
  const router = useRouter();
  const linkExpired = useSearchParams().get("link") === "expired";
  const [step, setStep] = useState<Step>({ kind: "email" });
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(
    linkExpired ? "That sign-in button has expired or was already used. Ask for a new code." : null,
  );

  async function sendCode(event: FormEvent) {
    event.preventDefault();
    const address = email.trim().toLowerCase();
    if (!address.includes("@")) {
      setError("Enter your email address.");
      return;
    }
    setBusy(true);
    setError(null);
    const { error } = await createClient().auth.signInWithOtp({ email: address });
    setBusy(false);
    if (error) {
      setError(
        error.status === 429
          ? "Too many codes asked for. Wait a minute, then try again."
          : "We couldn’t send the email. Check the address and try again.",
      );
      return;
    }
    setCode("");
    setStep({ kind: "code", email: address });
  }

  async function checkCode(event: FormEvent) {
    event.preventDefault();
    if (step.kind !== "code") return;
    const token = code.replace(/\D/g, "");
    if (token.length !== 6) {
      setError("Enter the 6-digit code from the email.");
      return;
    }
    setBusy(true);
    setError(null);
    const { error } = await createClient().auth.verifyOtp({ email: step.email, token, type: "email" });
    if (error) {
      setBusy(false);
      setError("That code didn’t work. Check it, or ask for a new one.");
      return;
    }
    router.replace("/today");
    router.refresh();
  }

  if (step.kind === "email") {
    return (
      <form onSubmit={sendCode} className="flex flex-col gap-6" noValidate>
        <div className="flex flex-col gap-2">
          <h1 className="font-display text-3xl font-bold tracking-tight">Sign in to Calendy</h1>
          <p className="text-muted">We’ll email you a code. No password needed.</p>
        </div>
        <div className="flex flex-col gap-2">
          <label htmlFor="email" className="text-sm font-semibold">
            Email address
          </label>
          <input
            id="email"
            type="email"
            autoComplete="email"
            inputMode="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={field}
            placeholder="you@example.com"
            required
          />
        </div>
        {error && (
          <p role="alert" className="text-sm font-semibold text-danger">
            {error}
          </p>
        )}
        <button type="submit" className={button} disabled={busy}>
          {busy ? "Sending…" : "Email me a code"}
        </button>
      </form>
    );
  }

  return (
    <form onSubmit={checkCode} className="flex flex-col gap-6" noValidate>
      <div className="flex flex-col gap-2">
        <h1 className="font-display text-3xl font-bold tracking-tight">Check your email</h1>
        <p className="text-muted">
          We sent a 6-digit code to <strong className="text-ink">{step.email}</strong>. You can also use the
          button in the email to sign in on this computer.
        </p>
      </div>
      <div className="flex flex-col gap-2">
        <label htmlFor="code" className="text-sm font-semibold">
          6-digit code
        </label>
        <input
          id="code"
          type="text"
          autoComplete="one-time-code"
          inputMode="numeric"
          maxLength={6}
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
          className={`${field} font-mono text-2xl tracking-[0.4em]`}
          placeholder="••••••"
          autoFocus
        />
      </div>
      {error && (
        <p role="alert" className="text-sm font-semibold text-danger">
          {error}
        </p>
      )}
      <button type="submit" className={button} disabled={busy}>
        {busy ? "Checking…" : "Sign in"}
      </button>
      <button
        type="button"
        className="text-sm font-semibold text-accent hover:underline"
        onClick={() => {
          setStep({ kind: "email" });
          setError(null);
        }}
      >
        Use a different email
      </button>
    </form>
  );
}
