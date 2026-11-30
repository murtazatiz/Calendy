"use client";

import { inviteProblem, isInviteStatus } from "@calendy/core";
import { useRouter, useSearchParams } from "next/navigation";
import { type FormEvent, useState } from "react";
import { fieldClass as field } from "@/components/auth-shell";
import { Button } from "@/components/button";
import { createClient } from "@/lib/supabase/client";

type Step = { kind: "email" } | { kind: "code"; email: string };


export function SignInForm() {
  const router = useRouter();
  const params = useSearchParams();
  const linkExpired = params.get("link") === "expired";
  const googleFailed = params.get("google") === "failed";
  const inviteIssue = params.get("invite");
  const invited = params.get("invited") === "1";
  const [step, setStep] = useState<Step>({ kind: "email" });
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(
    linkExpired
      ? "That sign-in button has expired or was already used. Ask for a new code."
      : googleFailed
        ? "Google sign-in didn’t finish. Try again, or use your email."
        : isInviteStatus(inviteIssue) && inviteIssue !== "valid"
          ? inviteProblem(inviteIssue)
          : null,
  );

  async function continueWithGoogle() {
    setBusy(true);
    setError(null);
    const { error } = await createClient().auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${window.location.origin}/auth/callback?next=/today` },
    });
    // On success the browser is already on its way to Google.
    if (error) {
      setBusy(false);
      setError("Google sign-in isn’t available right now. Use your email instead.");
    }
  }

  async function sendCode(event: FormEvent) {
    event.preventDefault();
    const address = email.trim().toLowerCase();
    if (!address.includes("@")) {
      setError("Enter your email address.");
      return;
    }
    setBusy(true);
    setError(null);
    const { error } = await createClient().auth.signInWithOtp({
      email: address,
      // Where the link in the email returns to on the live site (its email has no code).
      options: { emailRedirectTo: `${window.location.origin}/auth/callback?next=/today` },
    });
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
        {invited ? (
          <p role="status" className="rounded-2xl bg-sage px-4 py-3 text-[15px] text-ink">
            <strong className="font-semibold">You’re invited.</strong> Sign in with Google or your email to set up
            your account.
          </p>
        ) : null}
        <button
          type="button"
          onClick={continueWithGoogle}
          disabled={busy}
          className="flex h-[52px] w-full items-center justify-center gap-3 rounded-full border border-line-strong bg-surface text-base font-semibold text-ink transition-colors hover:border-ink hover:bg-tile disabled:opacity-60"
        >
          <GoogleMark />
          Continue with Google
        </button>
        <div className="flex items-center gap-3 text-sm text-muted" aria-hidden="true">
          <span className="h-px flex-1 bg-line" /> or <span className="h-px flex-1 bg-line" />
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
          We sent an email to <strong className="text-ink">{step.email}</strong>. Type the 6-digit code from it
          below, or open the link in the email on this device.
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

/** Google's "G", as its sign-in branding guidelines ask. */
function GoogleMark() {
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true" className="size-5">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}
