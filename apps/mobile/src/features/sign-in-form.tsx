import { useState } from "react";
import { View } from "react-native";
import { Body, ErrorText, Field, PrimaryButton, TextButton, Title } from "@/components/ui";
import { supabase } from "@/lib/supabase";

type Step = { kind: "email" } | { kind: "code"; email: string };

/** Sign in with the 6-digit code from the email (the email's button is for computers). */
export function SignInForm() {
  const [step, setStep] = useState<Step>({ kind: "email" });
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function sendCode() {
    const address = email.trim().toLowerCase();
    if (!address.includes("@")) {
      setError("Enter your email address.");
      return;
    }
    setBusy(true);
    setError(null);
    const { error } = await supabase.auth.signInWithOtp({ email: address });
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

  async function checkCode() {
    if (step.kind !== "code") return;
    const token = code.replace(/\D/g, "");
    if (token.length !== 6) {
      setError("Enter the 6-digit code from the email.");
      return;
    }
    setBusy(true);
    setError(null);
    const { error } = await supabase.auth.verifyOtp({ email: step.email, token, type: "email" });
    if (error) {
      setBusy(false);
      setError("That code didn’t work. Check it, or ask for a new one.");
    }
    // On success the session changes and the root layout moves on to the next screen.
  }

  if (step.kind === "email") {
    return (
      <View style={{ gap: 24 }}>
        <View style={{ gap: 8 }}>
          <Title>Sign in to Calendy</Title>
          <Body muted>We’ll email you a code. No password needed.</Body>
        </View>
        <Field
          label="Email address"
          value={email}
          onChangeText={setEmail}
          placeholder="you@example.com"
          keyboardType="email-address"
          autoCapitalize="none"
          autoComplete="email"
          textContentType="emailAddress"
          returnKeyType="send"
          onSubmitEditing={sendCode}
        />
        {error ? <ErrorText>{error}</ErrorText> : null}
        <PrimaryButton label="Email me a code" busyLabel="Sending…" busy={busy} onPress={sendCode} />
      </View>
    );
  }

  return (
    <View style={{ gap: 24 }}>
      <View style={{ gap: 8 }}>
        <Title>Check your email</Title>
        <Body muted>We sent a 6-digit code to {step.email}. Type it in below.</Body>
      </View>
      <Field
        label="6-digit code"
        value={code}
        onChangeText={(text) => setCode(text.replace(/\D/g, ""))}
        placeholder="••••••"
        keyboardType="number-pad"
        autoComplete="one-time-code"
        textContentType="oneTimeCode"
        maxLength={6}
        autoFocus
        returnKeyType="done"
        onSubmitEditing={checkCode}
        style={{ fontSize: 24, letterSpacing: 8 }}
      />
      {error ? <ErrorText>{error}</ErrorText> : null}
      <PrimaryButton label="Sign in" busyLabel="Checking…" busy={busy} onPress={checkCode} />
      <TextButton
        label="Use a different email"
        onPress={() => {
          setStep({ kind: "email" });
          setError(null);
        }}
      />
    </View>
  );
}
