"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { type FormEvent, useState } from "react";
import { fieldClass as field } from "@/components/auth-shell";
import { Button } from "@/components/button";
import { createClient } from "@/lib/supabase/client";

type Step = { kind: "email" } | { kind: "code"; email: string };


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
          <h1 className="display text-[2.75rem] text-ink">Sign in to Calendy</h1>
          <p className="text-[17px] text-muted">We’ll email you a code. No password needed.</p>
        </div>
        <div className="flex flex-col gap-2">
          <label htmlFor="email" className="text-sm font-semibold text-ink">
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
        <Button type="submit" label="Email me a code" busyLabel="Sending…" busy={busy} size="lg" arrow className="w-full" />
        <p className="text-center text-sm text-muted">Calendy is invite-only for now.</p>
      </form>
    );
  }

  return (
    <form onSubmit={checkCode} className="flex flex-col gap-6" noValidate>
      <div className="flex flex-col gap-2">
        <h1 className="display text-[2.75rem] text-ink">Check your email</h1>
        <p className="text-[17px] text-muted">
          We sent a 6-digit code to <strong className="text-ink">{step.email}</strong>. You can also use the
          button in the email to sign in on this computer.
        </p>
      </div>
      <div className="flex flex-col gap-2">
        <label htmlFor="code" className="text-sm font-semibold text-ink">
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
          className={`${field} h-14 text-center text-2xl font-semibold tracking-[0.5em] tabular-nums`}
          placeholder="••••••"
          autoFocus
        />
      </div>
      {error && (
        <p role="alert" className="text-sm font-semibold text-danger">
          {error}
        </p>
      )}
      <Button type="submit" label="Sign in" busyLabel="Checking…" busy={busy} size="lg" arrow className="w-full" />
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
