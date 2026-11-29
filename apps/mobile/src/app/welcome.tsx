import { View } from "react-native";
import { Screen, Wordmark } from "@/components/ui";
import { WelcomeForm } from "@/features/welcome-form";
import { useSession } from "@/lib/session";

export default function WelcomeScreen() {
  const { state, reloadProfile } = useSession();
  if (state.status !== "needs-profile") return null;
  return (
    <Screen>
      <Wordmark />
      <View style={{ flex: 1, justifyContent: "center", paddingBottom: 24 }}>
        <WelcomeForm userId={state.userId} onSaved={reloadProfile} />
      </View>
    </Screen>
  );
}
