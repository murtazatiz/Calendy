import {
  cleanName,
  normaliseUsername,
  PERSON_COLOURS,
  type PersonColourId,
  USERNAME_MAX,
  usernameCheck,
  usernameHint,
  type UsernameLookup,
  usernameProblem,
} from "@calendy/core";
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Body, ErrorText, Field, PrimaryButton, Title } from "@/components/ui";
import { supabase } from "@/lib/supabase";
import { fonts, useTheme } from "@/lib/theme";

/** First sign-in: name, Username (checked as it's typed) and colour. */
export function WelcomeForm({ userId, onSaved }: { userId: string; onSaved: () => Promise<void> | void }) {
  const { c, person } = useTheme();
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [colour, setColour] = useState<PersonColourId>("teal");
  const [lookup, setLookup] = useState<UsernameLookup | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const candidate = normaliseUsername(username);
  const problem = candidate ? usernameProblem(candidate) : null;
  useEffect(() => {
    if (!candidate || problem) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      const { data, error } = await supabase.rpc("username_available", { candidate });
      if (!cancelled) setLookup({ candidate, free: error ? null : data });
    }, 350);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [candidate, problem]);

  const check = usernameCheck(username, lookup);
  const hint = usernameHint(check);

  async function save() {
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
    const { error } = await supabase
      .from("profiles")
      .insert({ id: userId, name: cleanedName, username: check.username, colour });
    if (error) {
      setBusy(false);
      if (error.code === "23505") {
        setLookup({ candidate: check.username, free: false });
        setError("Someone just took that Username. Try another.");
      } else {
        setError("Something went wrong saving your details. Try again.");
      }
      return;
    }
    await onSaved();
  }

  return (
    <View style={{ gap: 24 }}>
      <View style={{ gap: 8 }}>
        <Title>Welcome to Calendy</Title>
        <Body muted>Three quick things, then you’re in.</Body>
      </View>

      <Field
        label="Your name"
        value={name}
        onChangeText={setName}
        placeholder="Asha"
        autoComplete="given-name"
        textContentType="givenName"
        maxLength={60}
      />

      <Field
        label="Username"
        prefix="@"
        value={username}
        onChangeText={setUsername}
        placeholder="asha"
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="username"
        maxLength={USERNAME_MAX + 1}
        hint={hint.text}
        hintTone={hint.tone}
      />

      <View style={{ gap: 12 }}>
        <Text style={[styles.label, { color: c.ink }]}>Your colour</Text>
        <View accessibilityRole="radiogroup" style={styles.swatches}>
          {PERSON_COLOURS.map((option) => {
            const selected = colour === option.id;
            return (
              <Pressable
                key={option.id}
                accessibilityRole="radio"
                accessibilityLabel={option.label}
                accessibilityState={{ checked: selected }}
                onPress={() => setColour(option.id)}
                hitSlop={4}
                style={[styles.swatchRing, { borderColor: selected ? c.ink : "transparent" }]}
              >
                <View style={[styles.swatch, { backgroundColor: person(option.id) }]} />
              </Pressable>
            );
          })}
        </View>
        <Body muted>Everything you add gets a stripe in this colour, so your family can tell who added what.</Body>
      </View>

      {error ? <ErrorText>{error}</ErrorText> : null}
      <PrimaryButton label="Continue" busyLabel="Saving…" busy={busy} onPress={save} />
    </View>
  );
}

const styles = StyleSheet.create({
  label: { fontFamily: fonts.semibold, fontSize: 14 },
  swatches: { flexDirection: "row", justifyContent: "space-between" },
  swatchRing: { borderWidth: 2.5, borderRadius: 999, padding: 2 },
  swatch: { width: 30, height: 30, borderRadius: 15 },
});
