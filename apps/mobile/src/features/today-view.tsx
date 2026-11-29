import { deviceTimeZone, formatDayHeading, localDateIn } from "@calendy/core";
import { StyleSheet, Text, View } from "react-native";
import { PersonBadge, TextButton, Wordmark } from "@/components/ui";
import type { Profile } from "@/lib/session";
import { fonts, useTheme } from "@/lib/theme";

/** Today, empty for now: Reminders arrive in issue #6. */
export function TodayView({
  profile,
  onSignOut,
  now = new Date(),
  timeZone = deviceTimeZone(),
}: {
  profile: Profile;
  onSignOut: () => void;
  now?: Date;
  timeZone?: string;
}) {
  const { c } = useTheme();
  return (
    <View style={{ gap: 28 }}>
      <View style={styles.header}>
        <Wordmark />
        <View style={styles.person}>
          <PersonBadge name={profile.name} colour={profile.colour} />
          <View>
            <Text style={[styles.name, { color: c.ink }]}>{profile.name}</Text>
            <Text style={[styles.username, { color: c.muted }]}>@{profile.username}</Text>
          </View>
        </View>
      </View>

      <View style={{ gap: 4 }}>
        <Text style={[styles.date, { color: c.muted }]}>{formatDayHeading(localDateIn(now, timeZone))}</Text>
        <Text accessibilityRole="header" style={[styles.title, { color: c.ink }]}>
          Today
        </Text>
      </View>

      <View style={[styles.empty, { backgroundColor: c.surface, borderColor: c.line }]}>
        <Text style={[styles.emptyTitle, { color: c.ink }]}>Nothing for today yet, {profile.name}.</Text>
        <Text style={[styles.emptyBody, { color: c.muted }]}>
          Your Reminders will show up here: medicines, bills, servicing and everyday to-dos.
        </Text>
      </View>

      <TextButton label="Sign out" onPress={onSignOut} />
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  person: { flexDirection: "row", alignItems: "center", gap: 10 },
  name: { fontFamily: fonts.semibold, fontSize: 14 },
  username: { fontFamily: fonts.regular, fontSize: 12 },
  date: { fontFamily: fonts.medium, fontSize: 14 },
  title: { fontFamily: fonts.display, fontSize: 36, lineHeight: 40, letterSpacing: -0.8 },
  empty: { borderWidth: 1, borderRadius: 16, paddingHorizontal: 24, paddingVertical: 36, gap: 8 },
  emptyTitle: { fontFamily: fonts.display, fontSize: 19, textAlign: "center" },
  emptyBody: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 22, textAlign: "center" },
});
