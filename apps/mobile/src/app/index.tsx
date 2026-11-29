import { Screen } from "@/components/ui";
import { TodayView } from "@/features/today-view";
import { useSession } from "@/lib/session";

export default function TodayScreen() {
  const { state, signOut } = useSession();
  if (state.status !== "ready") return null;
  return (
    <Screen>
      <TodayView profile={state.profile} onSignOut={signOut} />
    </Screen>
  );
}
