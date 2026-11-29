import { useState } from "react";
import { View } from "react-native";
import { Body, PrimaryButton, Screen, TextButton, Title, Wordmark } from "@/components/ui";
import { useSession } from "@/lib/session";

/** Signed in, but Calendy couldn't be reached to load the profile. */
export default function OfflineScreen() {
  const { reloadProfile, signOut } = useSession();
  const [busy, setBusy] = useState(false);
  return (
    <Screen>
      <Wordmark />
      <View style={{ flex: 1, justifyContent: "center", gap: 24, paddingBottom: 48 }}>
        <View style={{ gap: 8 }}>
          <Title>Can’t reach Calendy</Title>
          <Body muted>Check your internet connection, then try again.</Body>
        </View>
        <PrimaryButton
          label="Try again"
          busyLabel="Trying…"
          busy={busy}
          onPress={async () => {
            setBusy(true);
            await reloadProfile();
            setBusy(false);
          }}
        />
        <TextButton label="Sign out" onPress={signOut} />
      </View>
    </Screen>
  );
}
