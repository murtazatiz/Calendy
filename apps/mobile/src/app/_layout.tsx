import { BricolageGrotesque_700Bold } from "@expo-google-fonts/bricolage-grotesque/700Bold";
import { Figtree_400Regular } from "@expo-google-fonts/figtree/400Regular";
import { Figtree_500Medium } from "@expo-google-fonts/figtree/500Medium";
import { Figtree_600SemiBold } from "@expo-google-fonts/figtree/600SemiBold";
import { Figtree_700Bold } from "@expo-google-fonts/figtree/700Bold";
import { useFonts } from "expo-font";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { SessionProvider, useSession } from "@/lib/session";
import { useTheme } from "@/lib/theme";

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    Figtree_400Regular,
    Figtree_500Medium,
    Figtree_600SemiBold,
    Figtree_700Bold,
    BricolageGrotesque_700Bold,
  });
  return (
    <SessionProvider>
      <Navigator fontsLoaded={fontsLoaded} />
    </SessionProvider>
  );
}

/** Each screen is only reachable in the right state; Expo Router redirects otherwise. */
function Navigator({ fontsLoaded }: { fontsLoaded: boolean }) {
  const { state } = useSession();
  const { c } = useTheme();
  const ready = fontsLoaded && state.status !== "loading";

  useEffect(() => {
    if (ready) SplashScreen.hideAsync();
  }, [ready]);

  if (!ready) return null;
  return (
    <>
      <StatusBar style="auto" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.page } }}>
        <Stack.Protected guard={state.status === "signed-out"}>
          <Stack.Screen name="sign-in" />
        </Stack.Protected>
        <Stack.Protected guard={state.status === "needs-profile"}>
          <Stack.Screen name="welcome" />
        </Stack.Protected>
        <Stack.Protected guard={state.status === "offline"}>
          <Stack.Screen name="offline" />
        </Stack.Protected>
        <Stack.Protected guard={state.status === "ready"}>
          <Stack.Screen name="index" />
        </Stack.Protected>
      </Stack>
    </>
  );
}
