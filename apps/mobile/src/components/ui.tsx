import type { PersonColourId } from "@calendy/core";
import type { ReactNode } from "react";
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  type TextInputProps,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { fonts, useTheme } from "@/lib/theme";

export function Screen({ children }: { children: ReactNode }) {
  const { c } = useTheme();
  return (
    <SafeAreaView style={[styles.fill, { backgroundColor: c.page }]} edges={["top", "bottom"]}>
      <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          {children}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

// The logo mark (D-101), drawn from packages/core/src/logo.ts by `pnpm logo:assets`.
const LOGO_MARK = {
  light: require("../../assets/images/logo-mark.png"),
  dark: require("../../assets/images/logo-mark-dark.png"),
};

/** The logo lockup: the mark standing on the word's baseline, as on the web. */
export function Wordmark() {
  const { c, scheme } = useTheme();
  return (
    <View style={styles.wordmarkRow} accessible accessibilityLabel="Calendy">
      <Image source={LOGO_MARK[scheme]} style={styles.wordmarkMark} />
      <Text style={[styles.wordmark, { color: c.ink }]}>Calendy</Text>
    </View>
  );
}

export function Title({ children }: { children: ReactNode }) {
  const { c } = useTheme();
  return (
    <Text accessibilityRole="header" style={[styles.title, { color: c.ink }]}>
      {children}
    </Text>
  );
}

export function Body({ children, muted }: { children: ReactNode; muted?: boolean }) {
  const { c } = useTheme();
  return <Text style={[styles.body, { color: muted ? c.muted : c.ink }]}>{children}</Text>;
}

export function Field({
  label,
  hint,
  hintTone = "muted",
  prefix,
  ...input
}: TextInputProps & { label: string; hint?: string; hintTone?: "muted" | "ok" | "error"; prefix?: string }) {
  const { c } = useTheme();
  const hintColour = { muted: c.muted, ok: c.ink, error: c.danger }[hintTone];
  return (
    <View style={styles.field}>
      <Text style={[styles.label, { color: c.ink }]}>{label}</Text>
      <View style={[styles.inputBox, { backgroundColor: c.surface, borderColor: c.lineStrong }]}>
        {prefix ? <Text style={[styles.prefix, { color: c.muted }]}>{prefix}</Text> : null}
        <TextInput
          accessibilityLabel={label}
          placeholderTextColor={c.muted}
          style={[styles.input, { color: c.ink }]}
          {...input}
        />
      </View>
      {hint ? (
        <Text accessibilityLiveRegion="polite" style={[styles.hint, { color: hintColour }]}>
          {hint}
        </Text>
      ) : null}
    </View>
  );
}

export function ErrorText({ children }: { children: ReactNode }) {
  const { c } = useTheme();
  return (
    <Text accessibilityLiveRegion="assertive" style={[styles.error, { color: c.danger }]}>
      {children}
    </Text>
  );
}

export function PrimaryButton({
  label,
  busyLabel,
  busy,
  onPress,
}: {
  label: string;
  busyLabel?: string;
  busy?: boolean;
  onPress: () => void;
}) {
  const { c } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ busy: Boolean(busy), disabled: Boolean(busy) }}
      disabled={busy}
      onPress={onPress}
      style={({ pressed }) => [styles.primary, { backgroundColor: c.accent, opacity: busy || pressed ? 0.75 : 1 }]}
    >
      {busy ? <ActivityIndicator color={c.onAccent} /> : null}
      <Text style={[styles.primaryLabel, { color: c.onAccent }]}>{busy && busyLabel ? busyLabel : label}</Text>
    </Pressable>
  );
}

export function TextButton({ label, onPress }: { label: string; onPress: () => void }) {
  const { c } = useTheme();
  return (
    <Pressable accessibilityRole="button" onPress={onPress} hitSlop={8} style={styles.textButton}>
      <Text style={[styles.textButtonLabel, { color: c.accent }]}>{label}</Text>
    </Pressable>
  );
}

/** A person's initial in their chosen colour (D-037). */
export function PersonBadge({ name, colour, size = 32 }: { name: string; colour: PersonColourId; size?: number }) {
  const { c, person } = useTheme();
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.badge, { width: size, height: size, borderRadius: size / 2, backgroundColor: person(colour) }]}
    >
      <Text style={{ color: c.onPerson, fontFamily: fonts.bold, fontSize: size * 0.42 }}>
        {name.trim().charAt(0).toUpperCase() || "?"}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  scroll: { flexGrow: 1, paddingHorizontal: 20, paddingVertical: 16, gap: 24 },
  wordmarkRow: { flexDirection: "row", alignItems: "baseline" },
  wordmarkMark: { width: 19, height: 19, marginRight: 5.5 },
  wordmark: { fontFamily: fonts.display, fontSize: 24, letterSpacing: -0.5 },
  title: { fontFamily: fonts.display, fontSize: 34, lineHeight: 38, letterSpacing: -0.8 },
  body: { fontFamily: fonts.regular, fontSize: 16, lineHeight: 23 },
  field: { gap: 8 },
  label: { fontFamily: fonts.semibold, fontSize: 14 },
  inputBox: { flexDirection: "row", alignItems: "center", borderWidth: 1, borderRadius: 12, paddingHorizontal: 14 },
  prefix: { fontFamily: fonts.regular, fontSize: 16, marginRight: 2 },
  input: { flex: 1, fontFamily: fonts.regular, fontSize: 16, paddingVertical: 12 },
  hint: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 19 },
  error: { fontFamily: fonts.semibold, fontSize: 14, lineHeight: 19 },
  primary: {
    flexDirection: "row",
    gap: 10,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 999,
    paddingVertical: 14,
    paddingHorizontal: 24,
  },
  primaryLabel: { fontFamily: fonts.semibold, fontSize: 16 },
  textButton: { alignSelf: "center", paddingVertical: 6 },
  textButtonLabel: { fontFamily: fonts.semibold, fontSize: 14 },
  badge: { alignItems: "center", justifyContent: "center" },
});
